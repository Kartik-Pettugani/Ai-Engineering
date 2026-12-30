import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createRubricController } from "./controllers/rubricController.js";
import { createSubmissionController } from "./controllers/submissionController.js";
import { Review as DefaultReview } from "./models/Review.js";
import { Rubric as DefaultRubric } from "./models/Rubric.js";
import { Submission as DefaultSubmission } from "./models/Submission.js";
import { createRubricRoutes } from "./routes/rubricRoutes.js";
import { createReviewRoutes, createSubmissionRoutes } from "./routes/submissionRoutes.js";
import { HttpError, ProviderError } from "./utils/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, "../dist");

export function createApp({
  llm,
  Rubric = DefaultRubric,
  Submission = DefaultSubmission,
  Review = DefaultReview,
  reviewer,
} = {}) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const rubricController = createRubricController({ Rubric });
  const submissionController = createSubmissionController({
    Rubric,
    Submission,
    Review,
    llm,
    reviewer,
  });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "project-review-dashboard" });
  });

  app.use("/api/rubrics", createRubricRoutes(rubricController));
  app.use("/api/submissions", createSubmissionRoutes(submissionController));
  app.use("/api/reviews", createReviewRoutes(submissionController));

  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(clientDistPath, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.type("text").send(
        [
          "AI Project Submission Review Dashboard API",
          "Endpoints:",
          "  GET   /api/rubrics",
          "  POST  /api/rubrics",
          "  GET   /api/submissions",
          "  POST  /api/submissions",
          "  POST  /api/submissions/:id/reviews",
          "  GET   /api/submissions/:id/reviews",
          "  PATCH /api/reviews/:id/approve",
          "Run `npm run build` to serve the React UI.",
        ].join("\n")
      );
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  app.use((error, _req, res, _next) => {
    if (error?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error instanceof ProviderError) {
      return res.status(502).json({ error: error.message });
    }
    if (error?.name === "CastError" || error?.name === "ValidationError") {
      return res.status(400).json({ error: error.message });
    }
    console.error("Unhandled database or server error:", error?.message ?? error);
    return res.status(500).json({ error: "Internal database error. Please try again." });
  });

  return app;
}
