import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "./config/db.js";
import { InterviewProfile } from "./models/InterviewProfile.js";

dotenv.config({ quiet: true });

async function seed() {
  await connectDatabase();

  const starterProfiles = [
    {
      role: "Frontend Developer",
      experienceLevel: "Intermediate",
      topics: ["JavaScript", "React", "browser APIs"],
    },
    {
      role: "Backend Engineer",
      experienceLevel: "Advanced",
      topics: ["Node.js", "MongoDB", "API security", "caching"],
    },
    {
      role: "Junior Web Developer",
      experienceLevel: "Beginner",
      topics: ["HTML", "CSS", "JavaScript fundamentals"],
    },
  ];

  for (const profile of starterProfiles) {
    const existing = await InterviewProfile.findOne({
      role: profile.role,
      experienceLevel: profile.experienceLevel,
    });
    if (existing) {
      console.log(`Skipped existing profile: ${profile.role} (${profile.experienceLevel})`);
    } else {
      const created = await InterviewProfile.create(profile);
      console.log(`Seeded profile: ${created.role} - ${created.experienceLevel} (${created._id})`);
    }
  }

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
