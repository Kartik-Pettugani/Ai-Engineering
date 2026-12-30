// Map-backed RAM memory (no MongoDB required for Assignment 02).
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
    clear(conversationId) {
      return conversations.delete(conversationId);
    },
  };
}
