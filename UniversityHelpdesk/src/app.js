import express from "express";
import { answer } from "./helpdesk.js";

export function createApp(agent) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.type("text").send('University Helpdesk\n\nPOST /helpdesk/chat with Content-Type: application/json\n\n{"prompt":"Can I enter the library at 9 PM?"}'));
  app.post("/helpdesk/chat", async (req, res) => {
    const prompt = req.body?.prompt;
    if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "prompt must be a non-empty string." });
    try {
      return res.json({ response: await answer(agent, prompt.trim()) });
    } catch {
      return res.status(502).json({ error: "Unable to generate a helpdesk reply. Please try again." });
    }
  });
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    return next(error);
  });
  return app;
}
