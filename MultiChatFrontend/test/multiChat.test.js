import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, test } from "node:test";
import { randomUUID } from "node:crypto";
import { AIMessage } from "langchain";
import { createApp } from "../src/app.js";

async function startTestServer(t, invoke) {
  const server = createApp({ llm: { invoke } }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const post = async (body) => {
    const res = await fetch(`${baseUrl}/api/tutor/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: await res.json() };
  };
  const del = async (id) => fetch(`${baseUrl}/api/tutor/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
  return { post, del };
}

describe("MultiChatFrontend backend acceptance tests", () => {
  test("UUID chat A retains history across multiple turns with matching conversationId", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Reply from tutor."));
    const { post } = await startTestServer(t, invoke);
    const idA = randomUUID();

    const r1 = await post({ conversationId: idA, prompt: "Explain React hooks." });
    const r2 = await post({ conversationId: idA, prompt: "Give a simpler example." });

    assert.equal(r1.status, 200);
    assert.equal(r1.data.conversationId, idA);
    assert.equal(r2.status, 200);
    assert.equal(r2.data.conversationId, idA);
    assert.equal(invoke.mock.calls[1].arguments[0].length, 4); // system, u1, a1, u2
  });

  test("UUID chat B receives zero messages from chat A", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Isolated reply."));
    const { post } = await startTestServer(t, invoke);
    const idA = randomUUID();
    const idB = randomUUID();

    await post({ conversationId: idA, prompt: "My topic is Redux Toolkit." });
    await post({ conversationId: idB, prompt: "What was my topic?" });

    const msgsB = invoke.mock.calls[1].arguments[0];
    assert.equal(msgsB.length, 2); // system + current prompt only
    assert.ok(!msgsB.some((m) => m[1].includes("Redux")));
  });

  test("switching back to A after using B still has only A history", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Follow-up reply."));
    const { post } = await startTestServer(t, invoke);
    const idA = randomUUID();
    const idB = randomUUID();

    await post({ conversationId: idA, prompt: "Chat A first" });
    await post({ conversationId: idB, prompt: "Chat B secret" });
    await post({ conversationId: idA, prompt: "Chat A second" });

    const msgsA2 = invoke.mock.calls[2].arguments[0];
    assert.ok(msgsA2.some((m) => m[1] === "Chat A first"));
    assert.ok(!msgsA2.some((m) => m[1].includes("Chat B secret")));
  });

  test("DELETE clears target UUID server history without affecting other chats", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Ok"));
    const { post, del } = await startTestServer(t, invoke);
    const idA = randomUUID();
    const idB = randomUUID();

    await post({ conversationId: idA, prompt: "A1" });
    await post({ conversationId: idB, prompt: "B1" });
    assert.equal((await del(idA)).status, 204);

    await post({ conversationId: idA, prompt: "A2" });
    await post({ conversationId: idB, prompt: "B2" });
    assert.equal(invoke.mock.calls[2].arguments[0].length, 2);
    assert.equal(invoke.mock.calls[3].arguments[0].length, 4);
  });

  test("rejects invalid UUID/blank prompt with 400 and provider failure with 502 without saving", async (t) => {
    const invoke = t.mock.fn(async () => {
      throw new Error("provider boom");
    });
    const { post } = await startTestServer(t, invoke);

    assert.equal((await post({ conversationId: "bad id", prompt: "Hi" })).status, 400);
    assert.equal((await post({ conversationId: randomUUID(), prompt: "   " })).status, 400);
    assert.equal(invoke.mock.callCount(), 0);

    const fail = await post({ conversationId: randomUUID(), prompt: "Valid" });
    assert.equal(fail.status, 502);
    assert.ok(!fail.data.error.includes("provider boom"));
  });
});
