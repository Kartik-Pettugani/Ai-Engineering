import { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(() => crypto.randomUUID());
  const [messagesById, setMessagesById] = useState({});
  const [prompt, setPrompt] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [pendingById, setPendingById] = useState({});
  const [error, setError] = useState("");

  const activeMessages = messagesById[activeId] || [];
  const activeMeta = conversations.find((c) => c.id === activeId);
  const isSending = Boolean(pendingById[activeId]);

  async function refreshList() {
    const list = await api.listConversations();
    setConversations(list);
    return list;
  }

  async function openConversation(id) {
    setActiveId(id);
    setError("");
    setLoadingChat(true);
    try {
      const data = await api.getMessages(id);
      setMessagesById((prev) => ({ ...prev, [id]: data.messages }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingChat(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        setLoadingList(true);
        const list = await refreshList();
        if (list.length > 0) {
          await openConversation(list[0].id);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingList(false);
      }
    })();
  }, []);

  function handleNewChat() {
    const nextId = crypto.randomUUID();
    setActiveId(nextId);
    setMessagesById((prev) => ({ ...prev, [nextId]: [] }));
    setPrompt("");
    setError("");
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = prompt.trim();
    const originatingId = activeId;
    if (!text) {
      setError("Please enter a message before sending.");
      return;
    }
    if (pendingById[originatingId]) return;

    setPrompt("");
    setError("");
    setPendingById((prev) => ({ ...prev, [originatingId]: true }));
    setMessagesById((prev) => ({
      ...prev,
      [originatingId]: [...(prev[originatingId] || []), { role: "user", content: text }],
    }));

    try {
      const data = await api.sendMessage({ conversationId: originatingId, prompt: text });
      setMessagesById((prev) => ({
        ...prev,
        [originatingId]: [
          ...(prev[originatingId] || []),
          { role: "assistant", content: data.response },
        ],
      }));
      await refreshList();
    } catch (err) {
      // Remove optimistic user message when the turn was not persisted on server failure.
      setMessagesById((prev) => {
        const list = prev[originatingId] || [];
        return {
          ...prev,
          [originatingId]: list.slice(0, Math.max(0, list.length - 1)),
        };
      });
      setError(err.message || "Request failed. Turn was not saved.");
    } finally {
      setPendingById((prev) => ({ ...prev, [originatingId]: false }));
    }
  }

  return (
    <div className="chat-shell">
      <aside className="sidebar">
        <h1>Persistent AI Tutor</h1>
        <p className="sidebar-note">
          Week 3 · Assignment 03. Saved in MongoDB — chats reopen cleanly after browser refresh or
          server restart.
        </p>
        <button type="button" className="btn-primary" onClick={handleNewChat}>
          + New Chat
        </button>

        <div className="chat-list">
          {loadingList ? (
            <p className="sidebar-note">Loading saved conversations...</p>
          ) : conversations.length === 0 ? (
            <p className="sidebar-note">No saved chats yet. Send a message or run npm run seed.</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`chat-item ${conv.id === activeId ? "active" : ""}`}
                onClick={() => openConversation(conv.id)}
              >
                <div className="chat-item-title">
                  {pendingById[conv.id] ? "⏳ " : ""}
                  {conv.title}
                </div>
                <div className="chat-item-meta">
                  {new Date(conv.updatedAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      <main className="main-pane">
        <header className="chat-header">
          <div>
            <h2>{activeMeta?.title || "New Conversation"}</h2>
            <div className="id-pill">conversationId: {activeId}</div>
          </div>
          <span className="badge">MongoDB Persistent</span>
        </header>

        <div className="messages">
          {loadingChat ? (
            <div className="empty-state">Loading conversation history from MongoDB...</div>
          ) : activeMessages.length === 0 ? (
            <div className="empty-state">
              <p>
                <strong>Start or reopen a persistent chat</strong>
              </p>
              <p>
                Each successful turn upserts conversation metadata (retaining the original title) and
                stores both messages in MongoDB.
              </p>
            </div>
          ) : (
            activeMessages.map((msg, idx) => (
              <div key={idx} className={`bubble ${msg.role}`}>
                {msg.content}
              </div>
            ))
          )}
          {isSending && <div className="bubble assistant">Thinking...</div>}
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form className="composer" onSubmit={handleSend}>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a coding question or continue a saved chat..."
            disabled={isSending}
          />
          <button type="submit" className="btn-primary" disabled={isSending}>
            {isSending ? "Sending..." : "Send"}
          </button>
        </form>
      </main>
    </div>
  );
}
