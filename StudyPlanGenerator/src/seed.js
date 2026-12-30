import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "./config/db.js";
import { StudyGoal } from "./models/StudyGoal.js";
import { addUtcDays } from "./utils/dates.js";

dotenv.config({ quiet: true });

async function seed() {
  await connectDatabase();

  const starterGoals = [
    {
      title: "Master React Fundamentals",
      topics: ["Hooks", "Routing", "Redux"],
      deadline: addUtcDays(new Date(), 4),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    },
    {
      title: "REST APIs with Express & MongoDB",
      topics: ["Express Middleware", "Mongoose Schemas", "Error Handling"],
      deadline: addUtcDays(new Date(), 6),
      hoursPerDay: 2,
      proficiency: "Intermediate",
    },
  ];

  for (const goal of starterGoals) {
    const existing = await StudyGoal.findOne({ title: goal.title });
    if (existing) {
      console.log(`Skipped existing goal: ${goal.title} (${existing._id})`);
    } else {
      const created = await StudyGoal.create(goal);
      console.log(`Seeded goal: ${created.title} (${created._id})`);
    }
  }

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
