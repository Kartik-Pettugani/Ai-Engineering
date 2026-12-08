import express from "express";
import { evaluate } from "./evaluate.js";

export function createApp(llm) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.type("text").send([
    "AI Interview Feedback System",
    "In Postman, send POST /interview/evaluate with Content-Type: application/json",
    JSON.stringify({ topic: "JavaScript", difficulty: "beginner", question: "What is a closure?", candidateAnswer: "A function inside another function." }, null, 2),
    "Optional field: referenceAnswer",
  ].join("\n\n")));
  app.post("/interview/evaluate", async (req, res) => {
    const input = {};
    const fields = ["topic", "difficulty", "question", "candidateAnswer"];
    if (Object.hasOwn(req.body ?? {}, "referenceAnswer")) fields.push("referenceAnswer");
    for (const field of fields) {
      const value = req.body?.[field];
      if (typeof value !== "string" || !value.trim()) {
        return res.status(400).json({ error: field + " must be a non-empty string." });
      }
      input[field] = value.trim();
    }
    try {
      return res.json({ response: await evaluate(llm, input) });
    } catch {
      return res.status(502).json({ error: "Unable to generate interview feedback. Please try again." });
    }
  });
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    return next(error);
  });
  return app;
}
