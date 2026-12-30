import { generateTutorReply } from "../services/tutorService.js";
import { HttpError, validateChatRequest, validateConversationId } from "../utils/validation.js";

export function createTutorController({ llm, store, responder = generateTutorReply }) {
  return {
    async chat(req, res) {
      const { conversationId, prompt } = validateChatRequest(req.body);
      const history = await store.getHistory(conversationId);

      // Call the LLM before persisting so provider failures never write a partial/false turn.
      const response = await responder(llm, { history, prompt });
      await store.saveTurn({ conversationId, prompt, response });

      res.status(200).json({ conversationId, response });
    },

    async listConversations(_req, res) {
      const conversations = await store.listConversations();
      res.status(200).json(conversations);
    },

    async getConversationMessages(req, res) {
      const conversationId = validateConversationId(req.params.id);
      const result = await store.getConversationWithMessages(conversationId);
      if (!result) {
        throw new HttpError(404, "Conversation not found.");
      }
      res.status(200).json(result);
    },
  };
}
