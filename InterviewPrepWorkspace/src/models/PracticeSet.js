import mongoose from "mongoose";

export const RUBRIC_TYPES = ["conceptual", "coding"];

const practiceSetSchema = new mongoose.Schema({
  profileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "InterviewProfile",
    required: true,
    index: true,
  },
  questionCount: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
  },
  rubricType: {
    type: String,
    enum: RUBRIC_TYPES,
    default: "conceptual",
    required: true,
  },
  questionsText: {
    type: String,
    required: true,
    maxlength: 50000,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true,
  },
});

export const PracticeSet =
  mongoose.models.PracticeSet || mongoose.model("PracticeSet", practiceSetSchema);
