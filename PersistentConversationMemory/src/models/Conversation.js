import mongoose from "mongoose";

// Uses string conversationId as _id directly (not ObjectId) so external IDs map 1:1.
// Note: conversationId partitions history for this single-user local app; it is NOT authentication.
const conversationSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ updatedAt: -1 });

export const Conversation =
  mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);
