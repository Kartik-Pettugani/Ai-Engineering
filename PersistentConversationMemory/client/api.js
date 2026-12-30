async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  listConversations: () => request("/api/conversations"),
  getMessages: (conversationId) =>
    request(`/api/conversations/${encodeURIComponent(conversationId)}/messages`),
  sendMessage: ({ conversationId, prompt }) =>
    request("/api/tutor/chat", {
      method: "POST",
      body: JSON.stringify({ conversationId, prompt }),
    }),
};
