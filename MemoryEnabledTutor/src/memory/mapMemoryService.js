// Stage 3 (Production-pattern in-memory service):
// Uses a Map keyed by conversationId so each chat has isolated chronological history.
// Note: RAM storage resets on server restart, and ID partitioning is NOT authentication.
export function createMapMemoryService() {
  const conversations = new Map();

  return {
    getHistory(conversationId) {
      const history = conversations.get(conversationId);
      if (!history) return [];
      return history.map((msg) => ({ role: msg.role, content: msg.content }));
    },

    appendTurn(conversationId, prompt, response) {
      let history = conversations.get(conversationId);
      if (!history) {
        history = [];
        conversations.set(conversationId, history);
      }
      history.push(
        { role: "user", content: prompt },
        { role: "assistant", content: response }
      );
    },

    has(conversationId) {
      return conversations.has(conversationId);
    },

    clear(conversationId) {
      return conversations.delete(conversationId);
    },

    size() {
      return conversations.size;
    },
  };
}
