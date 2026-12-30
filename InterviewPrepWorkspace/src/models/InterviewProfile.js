import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];

const interviewProfileSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    experienceLevel: {
      type: String,
      enum: EXPERIENCE_LEVELS,
      required: true,
    },
    topics: {
      type: [String],
      required: true,
      validate: {
        validator: (items) =>
          Array.isArray(items) &&
          items.length > 0 &&
          items.every((item) => typeof item === "string" && item.trim().length > 0),
        message: "topics must be a non-empty array of non-empty strings.",
      },
    },
  },
  { timestamps: true }
);

export const InterviewProfile =
  mongoose.models.InterviewProfile || mongoose.model("InterviewProfile", interviewProfileSchema);
