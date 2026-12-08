import express from "express";
import { analyze } from "./research.js";

export function createApp(agent) {
  const app = express();
  app.use(express.json());
  app.get("/", (_req, res) => res.type("text").send("AI Career Research Assistant\n\nPOST /career/analyze with JSON:\n" + JSON.stringify({
    targetRole: "Backend Developer", currentSkills: ["Node.js"], experienceLevel: "Fresher", location: "India",
  }, null, 2)));
  app.post("/career/analyze", async (req, res) => {
    const body = req.body ?? {};
    const profile = {};
    for (const key of ["targetRole", "experienceLevel", "location"]) {
      if (typeof body[key] !== "string" || !body[key].trim()) return res.status(400).json({ error: key + " must be a non-empty string." });
      profile[key] = body[key].trim();
    }
    if (!Array.isArray(body.currentSkills) || body.currentSkills.some(skill => typeof skill !== "string" || !skill.trim())) {
      return res.status(400).json({ error: "currentSkills must be an array of non-empty strings." });
    }
    profile.currentSkills = body.currentSkills.map(skill => skill.trim());
    profile.weeksAvailable = Object.hasOwn(body, "weeksAvailable") ? body.weeksAvailable : 4;
    if (!Number.isInteger(profile.weeksAvailable) || profile.weeksAvailable < 1 || profile.weeksAvailable > 52) {
      return res.status(400).json({ error: "weeksAvailable must be an integer from 1 to 52." });
    }
    if (!agent) return res.status(503).json({ error: "Career research requires configured Gemini and Tavily credentials." });
    try {
      return res.json({ response: await analyze(agent, profile) });
    } catch {
      return res.status(502).json({ error: "Career research could not produce a verified report. Please try again." });
    }
  });
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    return next(error);
  });
  return app;
}
