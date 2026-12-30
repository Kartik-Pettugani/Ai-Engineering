import mongoose from "mongoose";
import { RUBRIC_TYPES } from "./PracticeSet.js";

const answerReviewSchema = new mongoose.Schema({
  profileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "InterviewProfile",
    required: true,
    index: true,
  },
  question: {
    type: String,
    required: true,
    trim: true,
    maxlength: 5000,
  },
  answer: {
    type: String,
    required: true,
    trim: true,
    maxlength: 20000,
  },
  rubricType: {
    type: String,
    enum: RUBRIC_TYPES,
    default: "conceptual",
    required: true,
  },
  feedback: {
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

export const AnswerReview =
  mongoose.models.AnswerReview || mongoose.model("AnswerReview", answerReviewSchema);
