import express from "express";
import { approvalSchema, chat } from "./assistant.js";

export function createApp(agent) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.type("text").send('Smart Expense Assistant\n\nPOST /expenses/chat with Content-Type: application/json\n\n{"prompt":"Where am I spending the most money and how much budget is left?"}'));
  app.post("/expenses/chat", async (req, res) => {
    const prompt = req.body?.prompt;
    if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "prompt must be a non-empty string." });
    const approval = approvalSchema.optional().safeParse(req.body.authorizeExpense);
    if (!approval.success) return res.status(400).json({ error: "authorizeExpense requires a category, positive INR amount with up to two decimals, and a requestId." });
    try {
      return res.json({ response: await chat(agent, prompt.trim(), approval.data) });
    } catch {
      return res.status(502).json({ error: "Unable to generate an expense reply. Please try again." });
    }
  });
  app.use((error, req, res, next) => error.type === "entity.parse.failed" ? res.status(400).json({ error: "Invalid JSON." }) : next(error));
  return app;
}
