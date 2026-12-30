import { Conversation as DefaultConversation } from "../models/Conversation.js";
import { Message as DefaultMessage } from "../models/Message.js";

function toIso(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function createConversationStore({
  Conversation = DefaultConversation,
  Message = DefaultMessage,
} = {}) {
  return {
    // Asynchronous retrieval sorted chronologically with _id as deterministic tie-breaker.
    // Returns plain lean objects projected strictly to { role, content }.
    async getHistory(conversationId) {
      const docs = await Message.find({ conversationId })
        .sort({ createdAt: 1, _id: 1 })
        .select("role content -_id")
        .lean();
      return docs.map((doc) => ({ role: doc.role, content: doc.content }));
    },

    // Upserts conversation metadata with insert-only title initialization (retains original title),
    // then stores user and assistant messages sequentially.
    // Note: without a MongoDB multi-document transaction, a failure after upsert or between
    // message inserts is NOT atomic and could leave metadata or a partial turn.
    async saveTurn({ conversationId, prompt, response }) {
      const now = new Date();
      const title = prompt.slice(0, 100);

      await Conversation.findOneAndUpdate(
        { _id: conversationId },
        {
          $setOnInsert: { title },
          $set: { updatedAt: now },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      await Message.create({
        conversationId,
        role: "user",
        content: prompt,
      });

      await Message.create({
        conversationId,
        role: "assistant",
        content: response,
      });
    },

    async listConversations() {
      const docs = await Conversation.find()
        .sort({ updatedAt: -1 })
        .select("_id title updatedAt")
        .lean();
      return docs.map((doc) => ({
        id: String(doc._id),
        title: doc.title,
        updatedAt: toIso(doc.updatedAt),
      }));
    },

    async getConversationWithMessages(conversationId) {
      const conversation = await Conversation.findById(conversationId).select("_id").lean();
      if (!conversation) return null;
      const messages = await this.getHistory(conversationId);
      return { conversationId: String(conversation._id), messages };
    },
  };
}
