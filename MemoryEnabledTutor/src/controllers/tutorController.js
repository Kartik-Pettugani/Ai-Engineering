import { generateTutorReply } from "../services/tutorService.js";
import { validateChatRequest, validateConversationId } from "../utils/validation.js";

export function createTutorController({ llm, memory, responder = generateTutorReply }) {
  return {
    async chat(req, res) {
      const { conversationId, prompt } = validateChatRequest(req.body);
      const history = memory.getHistory(conversationId);

      // Current prompt is intentionally NOT stored until generation succeeds,
      // ensuring it appears exactly once in the model request and failed turns leave history intact.
      const response = await responder(llm, { history, prompt });
      memory.appendTurn(conversationId, prompt, response);

      res.status(200).json({ conversationId, response });
    },

    async deleteConversation(req, res) {
      const conversationId = validateConversationId(req.params.id);
      memory.clear(conversationId);
      res.status(204).end();
    },
  };
}
