// Stage 2 (Intermediate exercise — intentionally UNSAFE for multiple chats):
// A single shared array mixes messages from all users/conversations together.
export function createSharedArrayMemory() {
  const sharedHistory = [];

  return {
    getHistory: () => sharedHistory.map((m) => ({ role: m.role, content: m.content })),
    appendTurn(prompt, response) {
      sharedHistory.push(
        { role: "user", content: prompt },
        { role: "assistant", content: response }
      );
    },
    clear() {
      sharedHistory.length = 0;
    },
  };
}
