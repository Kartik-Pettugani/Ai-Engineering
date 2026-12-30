import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, test } from "node:test";
import { AIMessage } from "langchain";
import { createApp } from "../src/app.js";

function createInMemoryMongoStore() {
  let seq = 1;
  const conversations = new Map();
  const messages = [];

  return {
    async getHistory(conversationId) {
      return messages
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => a.createdAt - b.createdAt || a._id - b._id)
        .map(({ role, content }) => ({ role, content }));
    },
    async saveTurn({ conversationId, prompt, response }) {
      const now = new Date(Date.now() + seq * 100);
      const existing = conversations.get(conversationId);
      if (existing) {
        existing.updatedAt = now; // Retains original title!
      } else {
        conversations.set(conversationId, {
          _id: conversationId,
          title: prompt.slice(0, 100),
          createdAt: now,
          updatedAt: now,
        });
      }
      messages.push({ _id: seq++, conversationId, role: "user", content: prompt, createdAt: now });
      messages.push({
        _id: seq++,
        conversationId,
        role: "assistant",
        content: response,
        createdAt: now,
      });
    },
    async listConversations() {
      return [...conversations.values()]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((c) => ({ id: c._id, title: c.title, updatedAt: c.updatedAt.toISOString() }));
    },
    async getConversationWithMessages(conversationId) {
      if (!conversations.has(conversationId)) return null;
      return { conversationId, messages: await this.getHistory(conversationId) };
    },
    _counts: () => ({ conversations: conversations.size, messages: messages.length }),
  };
}

async function startTestServer(t, { invoke, store = createInMemoryMongoStore() }) {
  const server = createApp({ llm: { invoke }, store }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const req = async (path, method = "GET", body) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };
  return { req, store };
}

describe("PersistentConversationMemory acceptance tests", () => {
  test("first turn creates 1 conversation + 2 messages; second turn keeps original title and creates 4 total messages", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Helpful reply."));
    const { req, store } = await startTestServer(t, { invoke });

    const firstPrompt = "Explain JavaScript closures clearly.";
    const r1 = await req("/api/tutor/chat", "POST", { conversationId: "persist-1", prompt: firstPrompt });
    assert.equal(r1.status, 200);
    assert.deepEqual(store._counts(), { conversations: 1, messages: 2 });

    const r2 = await req("/api/tutor/chat", "POST", {
      conversationId: "persist-1",
      prompt: "Now give me a shorter example.",
    });
    assert.equal(r2.status, 200);
    assert.deepEqual(store._counts(), { conversations: 1, messages: 4 });

    const list = await req("/api/conversations");
    assert.equal(list.status, 200);
    assert.equal(list.data[0].id, "persist-1");
    assert.equal(list.data[0].title, firstPrompt);
  });

  test("simulated server restart reusing same ID loads prior DB history into LLM context", async (t) => {
    const sharedStore = createInMemoryMongoStore();
    const invoke1 = t.mock.fn(async () => new AIMessage("Got it, JavaScript."));
    const s1 = await startTestServer(t, { invoke: invoke1, store: sharedStore });
    await s1.req("/api/tutor/chat", "POST", {
      conversationId: "restart-chat",
      prompt: "I prefer JavaScript.",
    });

    // Fresh server instance representing a restarted backend connected to the same DB.
    const invoke2 = t.mock.fn(async () => new AIMessage("You prefer JavaScript."));
    const s2 = await startTestServer(t, { invoke: invoke2, store: sharedStore });
    const follow = await s2.req("/api/tutor/chat", "POST", {
      conversationId: "restart-chat",
      prompt: "Which language do I prefer?",
    });

    assert.equal(follow.status, 200);
    const sentMessages = invoke2.mock.calls[0].arguments[0];
    assert.equal(sentMessages.length, 4);
    assert.equal(sentMessages[1][1], "I prefer JavaScript.");
    assert.equal(sentMessages[2][1], "Got it, JavaScript.");
    assert.equal(sentMessages[3][1], "Which language do I prefer?");
  });

  test("separate conversation IDs remain isolated and list sorts most recently updated first", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Ok."));
    const { req } = await startTestServer(t, { invoke });

    await req("/api/tutor/chat", "POST", { conversationId: "conv-a", prompt: "Topic A: React" });
    await req("/api/tutor/chat", "POST", { conversationId: "conv-b", prompt: "Topic B: SQL" });

    const msgsB = invoke.mock.calls[1].arguments[0];
    assert.equal(msgsB.length, 2); // No conv-a leakage
    assert.ok(!msgsB.some((m) => m[1].includes("React")));

    const list = await req("/api/conversations");
    assert.equal(list.data[0].id, "conv-b");
    assert.equal(list.data[1].id, "conv-a");
  });

  test("GET /api/conversations/:id/messages returns ordered messages or 404 for unknown ID", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Answer 1."));
    const { req } = await startTestServer(t, { invoke });

    await req("/api/tutor/chat", "POST", { conversationId: "history-1", prompt: "Question 1?" });

    const ok = await req("/api/conversations/history-1/messages");
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.data, {
      conversationId: "history-1",
      messages: [
        { role: "user", content: "Question 1?" },
        { role: "assistant", content: "Answer 1." },
      ],
    });

    const missing = await req("/api/conversations/unknown-id/messages");
    assert.equal(missing.status, 404);
    assert.equal((await req("/api/conversations/bad id!/messages")).status, 400);
  });

  test("provider failure returns 502 and stores no turn", async (t) => {
    const invoke = t.mock.fn(async () => {
      throw new Error("secret provider stack");
    });
    const { req, store } = await startTestServer(t, { invoke });

    const res = await req("/api/tutor/chat", "POST", {
      conversationId: "fail-chat",
      prompt: "Should not persist.",
    });
    assert.equal(res.status, 502);
    assert.ok(!res.data.error.includes("secret provider"));
    assert.deepEqual(store._counts(), { conversations: 0, messages: 0 });
  });

  test("database failure returns controlled HTTP 500 with no false success", async (t) => {
    const brokenStore = {
      async getHistory() {
        throw new Error("MongoNetworkError: connection dropped");
      },
      async saveTurn() {},
      async listConversations() {
        throw new Error("MongoNetworkError: connection dropped");
      },
      async getConversationWithMessages() {
        throw new Error("MongoNetworkError: connection dropped");
      },
    };
    const invoke = t.mock.fn();
    const { req } = await startTestServer(t, { invoke, store: brokenStore });

    const chatRes = await req("/api/tutor/chat", "POST", {
      conversationId: "db-down",
      prompt: "Hello",
    });
    assert.equal(chatRes.status, 500);
    assert.equal(invoke.mock.callCount(), 0);
    assert.ok(!chatRes.data.error.includes("MongoNetworkError"));
    assert.equal((await req("/api/conversations")).status, 500);
  });
});
