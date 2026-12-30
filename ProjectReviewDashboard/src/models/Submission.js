import mongoose from "mongoose";

export const SUBMISSION_STATUSES = ["pending", "reviewed"];

const submissionSchema = new mongoose.Schema(
  {
    rubricId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Rubric",
      required: true,
      index: true,
    },
    projectName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },
    codeExcerpt: {
      type: String,
      default: "",
      maxlength: 30000,
    },
    status: {
      type: String,
      enum: SUBMISSION_STATUSES,
      default: "pending",
      required: true,
    },
  },
  { timestamps: true }
);

export const Submission =
  mongoose.models.Submission || mongoose.model("Submission", submissionSchema);
