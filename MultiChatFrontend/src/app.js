import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createTutorController } from "./controllers/tutorController.js";
import { createMapMemoryService } from "./memory/mapMemoryService.js";
import { createTutorRoutes } from "./routes/tutorRoutes.js";
import { HttpError, ProviderError } from "./utils/validation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, "../dist");

export function createApp({ llm, memory = createMapMemoryService(), responder } = {}) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const tutorController = createTutorController({ llm, memory, responder });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "multi-chat-frontend", storage: "map-ram" });
  });

  app.use("/api/tutor", createTutorRoutes(tutorController));

  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(clientDistPath, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.type("text").send("Multi-Conversation AI Chat UI API. Run `npm run build` to serve React UI.");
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
    console.error("Unhandled server error:", error?.message ?? error);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
