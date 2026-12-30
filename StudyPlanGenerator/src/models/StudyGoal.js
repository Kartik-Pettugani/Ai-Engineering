import mongoose from "mongoose";

export const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced"];

const studyGoalSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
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
    deadline: {
      type: Date,
      required: true,
    },
    hoursPerDay: {
      type: Number,
      required: true,
      min: 0.25,
      max: 24,
    },
    proficiency: {
      type: String,
      enum: PROFICIENCY_LEVELS,
      required: true,
    },
  },
  { timestamps: true }
);

export const StudyGoal = mongoose.models.StudyGoal || mongoose.model("StudyGoal", studyGoalSchema);
