import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "./config/db.js";
import { Rubric } from "./models/Rubric.js";
import { Submission } from "./models/Submission.js";

dotenv.config({ quiet: true });

async function seed() {
  await connectDatabase();

  let rubric = await Rubric.findOne({ title: "Express REST API Mini-Project Rubric" });
  if (!rubric) {
    rubric = await Rubric.create({
      title: "Express REST API Mini-Project Rubric",
      assignmentInstructions:
        "Submit a brief summary and key code excerpts showing CRUD endpoints, input validation, error handling, and clean module structure. Only cite what appears in the supplied excerpts.",
      criteria: [
        {
          name: "Functionality",
          description: "Endpoints implement the required CRUD operations with accurate status codes.",
        },
        {
          name: "Validation",
          description: "Invalid payloads and malformed IDs are rejected before database writes.",
        },
        {
          name: "Error handling",
          description: "Failures return structured, non-leaky HTTP error responses.",
        },
        {
          name: "Code organization",
          description: "Routes, controllers, models, and validation helpers are cleanly separated.",
        },
      ],
    });
    console.log(`Seeded rubric: ${rubric.title} (${rubric._id})`);
  } else {
    console.log(`Skipped existing rubric: ${rubric.title}`);
  }

  const starterSubmissions = [
    {
      rubricId: rubric._id,
      projectName: "Task Tracker API (Synthetic Sample)",
      summary:
        "Built an Express + Mongoose task API with POST/GET routes and basic input validation. Error handling uses a centralized middleware returning generic 500 messages.",
      codeExcerpt: `export function validateTask(body) {
  if (!body || typeof body.title !== "string" || !body.title.trim()) {
    throw new HttpError(400, "title must be a non-empty string.");
  }
  return { title: body.title.trim() };
}

app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  return res.status(500).json({ error: "Internal server error." });
});`,
    },
    {
      rubricId: rubric._id,
      projectName: "Notes Service — Summary Only (Synthetic Sample)",
      summary:
        "Implemented notes CRUD using Express and MongoDB with validation and modular folders. No code excerpt attached.",
      codeExcerpt: "",
    },
  ];

  for (const sub of starterSubmissions) {
    const existing = await Submission.findOne({ projectName: sub.projectName });
    if (!existing) {
      const created = await Submission.create(sub);
      console.log(`Seeded submission: ${created.projectName} (${created._id})`);
    } else {
      console.log(`Skipped existing submission: ${sub.projectName}`);
    }
  }

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
