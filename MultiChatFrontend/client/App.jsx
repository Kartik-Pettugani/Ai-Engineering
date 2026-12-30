import { useState } from "react";
import { clearServerConversation, sendTutorMessage } from "./api.js";

function createEmptyConversation(id = crypto.randomUUID()) {
  return {
    id,
    title: "New Chat",
    messages: [],
  };
}

function makeTitleFromPrompt(prompt) {
  const clean = prompt.trim();
  return clean.length > 42 ? `${clean.slice(0, 42)}...` : clean;
}

export default function App() {
  // Lazy initializer creates the initial UUID once per page load (never per request).
  const [initialChat] = useState(() => createEmptyConversation());
  const [conversations, setConversations] = useState(() => ({
    [initialChat.id]: initialChat,
  }));
  const [activeId, setActiveId] = useState(initialChat.id);
  const [prompt, setPrompt] = useState("");
  const [pendingById, setPendingById] = useState({});
  const [errorById, setErrorById] = useState({});

  const chatList = Object.values(conversations);
  const activeChat = conversations[activeId];
  const isActivePending = Boolean(pendingById[activeId]);
  const activeError = errorById[activeId] || "";

  function handleNewChat() {
    const next = createEmptyConversation();
    setConversations((prev) => ({ [next.id]: next, ...prev }));
    setActiveId(next.id);
    setPrompt("");
  }

  function handleSelectChat(id) {
    if (!conversations[id]) return;
    setActiveId(id);
  }

  // Bonus: local-only delete vs deleting both local UI state and server RAM history.
  async function handleDeleteChat(id, alsoDeleteServer) {
    if (pendingById[id]) return;
    if (alsoDeleteServer) {
      try {
        await clearServerConversation(id);
      } catch (err) {
        setErrorById((prev) => ({ ...prev, [id]: err.message }));
        return;
      }
    }
    setConversations((prev) => {
      const next = { ...prev };
      delete next[id];
      const remaining = Object.keys(next);
      if (remaining.length === 0) {
        const fresh = createEmptyConversation();
        next[fresh.id] = fresh;
        setActiveId(fresh.id);
      } else if (activeId === id) {
        setActiveId(remaining[0]);
      }
      return next;
    });
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = prompt.trim();
    const originatingId = activeId;
    if (!text) {
      setErrorById((prev) => ({ ...prev, [originatingId]: "Please enter a message before sending." }));
      return;
    }
    if (pendingById[originatingId]) return;

    setPrompt("");
    setErrorById((prev) => ({ ...prev, [originatingId]: "" }));
    setPendingById((prev) => ({ ...prev, [originatingId]: true }));

    setConversations((prev) => {
      const current = prev[originatingId];
      if (!current) return prev;
      return {
        ...prev,
        [originatingId]: {
          ...current,
          title: current.messages.length === 0 ? makeTitleFromPrompt(text) : current.title,
          messages: [...current.messages, { role: "user", content: text }],
        },
      };
    });

    try {
      // Reply is always routed back to the captured originatingId, even if the user switched tabs.
      const data = await sendTutorMessage({ conversationId: originatingId, prompt: text });
      setConversations((prev) => {
        const target = prev[originatingId];
        if (!target) return prev;
        return {
          ...prev,
          [originatingId]: {
            ...target,
            messages: [...target.messages, { role: "assistant", content: data.response }],
          },
        };
      });
    } catch (err) {
      setErrorById((prev) => ({
        ...prev,
        [originatingId]: err.message || "Request failed. No assistant response was added.",
      }));
    } finally {
      setPendingById((prev) => ({ ...prev, [originatingId]: false }));
    }
  }

  return (
    <div className="chat-shell">
      <aside className="sidebar">
        <h1>Multi-Chat Tutor</h1>
        <p className="sidebar-note">
          Week 3 · Assignment 02. In-memory only (no MongoDB or localStorage): refreshing the page
          clears this chat list.
        </p>
        <button type="button" className="btn-primary" onClick={handleNewChat}>
          + New Chat
        </button>

        <div className="chat-list">
          {chatList.map((chat) => (
            <div
              key={chat.id}
              className={`chat-item ${chat.id === activeId ? "active" : ""}`}
              onClick={() => handleSelectChat(chat.id)}
            >
              <div className="chat-item-title">
                {pendingById[chat.id] ? "⏳ " : ""}
                {chat.title}
              </div>
              <div className="chat-item-meta">{chat.id.slice(0, 8)}... · {chat.messages.length} msgs</div>
            </div>
          ))}
        </div>
      </aside>

      <main className="main-pane">
        <header className="chat-header">
          <div>
            <h2>{activeChat?.title || "Chat"}</h2>
            <div className="id-pill">conversationId: {activeId}</div>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn-danger"
              disabled={isActivePending}
              onClick={() => handleDeleteChat(activeId, false)}
              title="Removes chat from React UI only; server RAM retains history"
            >
              Delete Local
            </button>
            <button
              type="button"
              className="btn-danger"
              disabled={isActivePending}
              onClick={() => handleDeleteChat(activeId, true)}
              title="Removes chat from React UI AND calls DELETE /api/tutor/conversations/:id"
            >
              Clear Local + Server
            </button>
          </div>
        </header>

        <div className="messages">
          {!activeChat || activeChat.messages.length === 0 ? (
            <div className="empty-state">
              <p>
                <strong>Start a new conversation</strong>
              </p>
              <p>
                Each chat receives a stable UUID from <code>crypto.randomUUID()</code>. Switch chats
                or click New Chat to keep topics isolated.
              </p>
            </div>
          ) : (
            activeChat.messages.map((msg, idx) => (
              <div key={idx} className={`bubble ${msg.role}`}>
                {msg.content}
              </div>
            ))
          )}
          {isActivePending && <div className="bubble assistant">Thinking...</div>}
        </div>

        {activeError && <div className="alert-error">{activeError}</div>}

        <form className="composer" onSubmit={handleSend}>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask a React, JavaScript, or interview prep question..."
            disabled={isActivePending}
          />
          <button type="submit" className="btn-primary" disabled={isActivePending}>
            {isActivePending ? "Sending..." : "Send"}
          </button>
        </form>
      </main>
    </div>
  );
}
