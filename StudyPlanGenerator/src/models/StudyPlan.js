import mongoose from "mongoose";

export const MAX_PLAN_LENGTH = 50000;

const studyPlanSchema = new mongoose.Schema(
  {
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyGoal",
      required: true,
      index: true,
    },
    goalVersion: {
      type: String,
      required: true,
    },
    days: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
    },
    availableHours: {
      type: Number,
      required: true,
      min: 0.25,
    },
    generatedPlan: {
      type: String,
      required: true,
      maxlength: MAX_PLAN_LENGTH,
    },
    source: {
      type: String,
      enum: ["ai", "manual"],
      default: "ai",
      required: true,
    },
    previewId: {
      type: String,
      trim: true,
      maxlength: 128,
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

export const StudyPlan = mongoose.models.StudyPlan || mongoose.model("StudyPlan", studyPlanSchema);
