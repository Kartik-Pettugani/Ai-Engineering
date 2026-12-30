import mongoose from "mongoose";

export const REVIEW_STATUSES = ["draft", "approved"];
export const MAX_FEEDBACK_LENGTH = 50000;

const reviewSchema = new mongoose.Schema(
  {
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Submission",
      required: true,
      index: true,
    },
    draftFeedback: {
      type: String,
      required: true,
      maxlength: MAX_FEEDBACK_LENGTH,
    },
    finalFeedback: {
      type: String,
      default: null,
      maxlength: MAX_FEEDBACK_LENGTH,
    },
    status: {
      type: String,
      enum: REVIEW_STATUSES,
      default: "draft",
      required: true,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const Review = mongoose.models.Review || mongoose.model("Review", reviewSchema);
