import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createGoalController } from "./controllers/goalController.js";
import { createPlanController } from "./controllers/planController.js";
import { StudyGoal as DefaultStudyGoal } from "./models/StudyGoal.js";
import { StudyPlan as DefaultStudyPlan } from "./models/StudyPlan.js";
import { createGoalRoutes } from "./routes/goalRoutes.js";
import { createPlanRoutes } from "./routes/planRoutes.js";
import { HttpError, ProviderError } from "./utils/errors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, "../dist");

export function createApp({
  llm,
  StudyGoal = DefaultStudyGoal,
  StudyPlan = DefaultStudyPlan,
  planner,
  now,
  createPreviewId,
} = {}) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const goalController = createGoalController({ StudyGoal, now });
  const planController = createPlanController({
    StudyGoal,
    StudyPlan,
    llm,
    planner,
    now,
    createPreviewId,
  });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "study-plan-generator" });
  });

  app.use("/api/goals", createGoalRoutes(goalController));
  app.use("/api/plans", createPlanRoutes(planController));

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
          "Personalized AI Study Plan Generator API",
          "Endpoints:",
          "  GET    /api/goals",
          "  POST   /api/goals",
          "  PATCH  /api/goals/:id",
          "  DELETE /api/goals/:id",
          "  GET    /api/plans",
          "  POST   /api/plans/preview",
          "  POST   /api/plans/confirm",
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
    if (error?.code === 11000) {
      return res.status(409).json({ error: "Duplicate record conflict. This preview may already be saved." });
    }
    console.error("Unhandled database or server error:", error?.message ?? error);
    return res.status(500).json({ error: "Internal database error. Please try again." });
  });

  return app;
}
