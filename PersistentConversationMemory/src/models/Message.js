import mongoose from "mongoose";

// Note: conversationId is a logical reference (MongoDB does not automatically enforce foreign keys).
const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      ref: "Conversation",
      required: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 50000,
    },
  },
  { timestamps: true }
);

// Compound index supports fast chronological retrieval with deterministic _id tie-breaking.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);
