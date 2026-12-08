import express from "express";
import { tones } from "./policy.js";

export function createApp(draftReply) {
  const app = express();
  app.use(express.json());

  app.get("/", (req, res) => {
    res.type("text").send([
      "AI Customer Support Assistant",
      "",
      "To draft a reply, send this request using Postman:",
      "POST /support/reply",
      "Content-Type: application/json",
      "",
      JSON.stringify({ customerName: "Rahul", complaint: "My order arrived damaged.", tone: "professional" }, null, 2),
      "",
      "Available tones: " + [...tones.keys()].join(", "),
    ].join("\n"));
  });

  app.post("/support/reply", async (req, res) => {
    const input = {};
    for (const field of ["customerName", "complaint", "tone"]) {
      const value = req.body?.[field];
      if (typeof value !== "string" || !value.trim()) {
        return res.status(400).json({ error: field + " must be a non-empty string." });
      }
      input[field] = value.trim();
    }
    if (!tones.has(input.tone)) {
      return res.status(400).json({ error: "tone must be one of " + [...tones.keys()].join(", ") + "." });
    }

    try {
      const response = await draftReply(input);
      return res.json({ response });
    } catch {
      return res.status(502).json({ error: "Unable to generate a support reply. Please try again." });
    }
  });

  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    return next(error);
  });
  return app;
}
