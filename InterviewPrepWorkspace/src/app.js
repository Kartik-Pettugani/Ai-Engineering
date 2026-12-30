import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createPracticeController } from "./controllers/practiceController.js";
import { createProfileController } from "./controllers/profileController.js";
import { AnswerReview as DefaultAnswerReview } from "./models/AnswerReview.js";
import { InterviewProfile as DefaultInterviewProfile } from "./models/InterviewProfile.js";
import { PracticeSet as DefaultPracticeSet } from "./models/PracticeSet.js";
import { createPracticeRoutes } from "./routes/practiceRoutes.js";
import { createProfileRoutes } from "./routes/profileRoutes.js";
import { HttpError, ProviderError } from "./utils/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, "../dist");

export function createApp({
  llm,
  InterviewProfile = DefaultInterviewProfile,
  PracticeSet = DefaultPracticeSet,
  AnswerReview = DefaultAnswerReview,
  interviewer,
  evaluator,
} = {}) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const profileController = createProfileController({
    InterviewProfile,
    PracticeSet,
    AnswerReview,
  });
  const practiceController = createPracticeController({
    InterviewProfile,
    PracticeSet,
    AnswerReview,
    llm,
    interviewer,
    evaluator,
  });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "interview-prep-workspace" });
  });

  app.use("/api/profiles", createProfileRoutes(profileController));
  app.use("/api/practice", createPracticeRoutes(practiceController));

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
          "AI Interview Preparation Workspace API",
          "Endpoints:",
          "  POST /api/profiles",
          "  GET  /api/profiles",
          "  POST /api/practice/generate",
          "  POST /api/practice/review",
          "  GET  /api/profiles/:id/reviews",
          "  GET  /api/profiles/:id/practice-sets",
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
