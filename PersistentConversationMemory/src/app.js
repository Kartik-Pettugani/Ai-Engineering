import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createTutorController } from "./controllers/tutorController.js";
import { createConversationRoutes, createTutorRoutes } from "./routes/tutorRoutes.js";
import { createConversationStore } from "./services/conversationStore.js";
import { HttpError, ProviderError } from "./utils/validation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistPath = path.resolve(__dirname, "../dist");

export function createApp({ llm, store, Conversation, Message, responder } = {}) {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const activeStore = store ?? createConversationStore({ Conversation, Message });
  const controller = createTutorController({ llm, store: activeStore, responder });

  app.get("/api/health", (_req, res) => {
    res
      .status(200)
      .json({ status: "ok", service: "persistent-conversation-memory", storage: "mongodb" });
  });

  app.use("/api/tutor", createTutorRoutes(controller));
  app.use("/api/conversations", createConversationRoutes(controller));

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
          "Persistent AI Conversation History API",
          "Endpoints:",
          "  POST /api/tutor/chat                  { conversationId, prompt }",
          "  GET  /api/conversations               list conversations (latest updated first)",
          "  GET  /api/conversations/:id/messages  chronological messages (404 if unknown)",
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
