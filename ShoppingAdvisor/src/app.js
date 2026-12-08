import express from "express";
import { respond } from "./advisor.js";

export function createApp(agent) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.type("text").send('Shopping Advisor\n\nPOST /shopping/chat with Content-Type: application/json\n\n{"prompt":"Which 16GB laptops can I buy within INR 60,000?"}'));
  app.post("/shopping/chat", async (req, res) => {
    const prompt = req.body?.prompt;
    if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "prompt must be a non-empty string." });
    try {
      return res.json({ response: await respond(agent, prompt.trim()) });
    } catch {
      return res.status(502).json({ error: "Unable to generate a shopping reply. Please try again." });
    }
  });
  app.use((error, req, res, next) => error.type === "entity.parse.failed" ? res.status(400).json({ error: "Invalid JSON." }) : next(error));
  return app;
}
