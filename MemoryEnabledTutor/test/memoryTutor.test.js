import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, test } from "node:test";
import { AIMessage } from "langchain";
import { createApp } from "../src/app.js";
import { createMapMemoryService } from "../src/memory/mapMemoryService.js";
import { createSharedArrayMemory } from "../src/memory/sharedArrayMemory.js";
import { createStatelessMemory } from "../src/memory/statelessMemory.js";

async function startTestServer(t, invoke, memory = createMapMemoryService()) {
  const server = createApp({ llm: { invoke }, memory }).listen(0, "127.0.0.1");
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
  const del = async (id) => {
    const res = await fetch(`${baseUrl}/api/tutor/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return { status: res.status };
  };
  return { post, del, memory };
}

describe("memory implementations (dependency-free unit tests)", () => {
  test("stateless memory never retains prior turns", () => {
    const mem = createStatelessMemory();
    mem.appendTurn("Pref JS", "Noted JS");
    assert.deepEqual(mem.getHistory(), []);
  });

  test("shared array leaks history across conversations", () => {
    const mem = createSharedArrayMemory();
    mem.appendTurn("Chat A: JavaScript", "JS reply");
    assert.equal(mem.getHistory().length, 2);
  });

  test("map memory isolates conversations and clears only target ID", () => {
    const mem = createMapMemoryService();
    mem.appendTurn("chat-a", "Pref JS", "JS reply");
    mem.appendTurn("chat-b", "Pref Python", "Python reply");
    assert.equal(mem.getHistory("chat-a").length, 2);
    assert.equal(mem.getHistory("chat-b").length, 2);
    mem.clear("chat-a");
    assert.equal(mem.getHistory("chat-a").length, 0);
    assert.equal(mem.getHistory("chat-b").length, 2);
  });
});

describe("MemoryEnabledTutor HTTP acceptance tests", () => {
  test("isolates Chat A and Chat B histories and includes current prompt exactly once", async (t) => {
    const invoke = t.mock.fn(async (messages) => {
      const joined = messages.map((m) => m[1]).join(" ");
      if (joined.includes("Python")) return new AIMessage("You prefer Python.");
      if (joined.includes("JavaScript")) return new AIMessage("You prefer JavaScript.");
      return new AIMessage("Hello!");
    });
    const { post } = await startTestServer(t, invoke);

    await post({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
    await post({ conversationId: "chat-b", prompt: "My preferred language is Python." });

    const followA = await post({ conversationId: "chat-a", prompt: "Which language did I prefer?" });
    const followB = await post({ conversationId: "chat-b", prompt: "Which language did I prefer?" });

    assert.equal(followA.status, 200);
    assert.equal(followA.data.response, "You prefer JavaScript.");
    assert.equal(followB.status, 200);
    assert.equal(followB.data.response, "You prefer Python.");

    const msgsA = invoke.mock.calls[2].arguments[0];
    assert.equal(msgsA[0][0], "system");
    assert.equal(msgsA.length, 4); // system, turn1 user, turn1 ai, current user
    const currentPromptCount = msgsA.filter((m) => m[1] === "Which language did I prefer?").length;
    assert.equal(currentPromptCount, 1);
    assert.ok(!msgsA.some((m) => m[1].includes("Python")));
  });

  test("simplify follow-up receives previous assistant message", async (t) => {
    let n = 0;
    const invoke = t.mock.fn(async () =>
      new AIMessage(++n === 1 ? "function outer(){ const x = 1; return () => x; }" : "Simpler explanation.")
    );
    const { post } = await startTestServer(t, invoke);

    await post({ conversationId: "closures-1", prompt: "Show a closure example." });
    await post({ conversationId: "closures-1", prompt: "Simplify the previous example." });

    const turn2 = invoke.mock.calls[1].arguments[0];
    assert.equal(turn2[2][0], "ai");
    assert.match(turn2[2][1], /function outer/);
  });

  test("DELETE clears only target conversation and returns 204", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Reply"));
    const { post, del, memory } = await startTestServer(t, invoke);

    await post({ conversationId: "chat-a", prompt: "Remember JS" });
    await post({ conversationId: "chat-b", prompt: "Remember Python" });

    const cleared = await del("chat-a");
    assert.equal(cleared.status, 204);
    assert.equal(memory.getHistory("chat-a").length, 0);
    assert.equal(memory.getHistory("chat-b").length, 2);

    await post({ conversationId: "chat-a", prompt: "Fresh start" });
    assert.equal(invoke.mock.calls[2].arguments[0].length, 2); // system + current prompt only
  });

  test("invalid IDs and blank prompts return 400 with zero model calls", async (t) => {
    const invoke = t.mock.fn();
    const { post, del } = await startTestServer(t, invoke);

    assert.equal((await post({ conversationId: "", prompt: "Hi" })).status, 400);
    assert.equal((await post({ conversationId: "bad id!", prompt: "Hi" })).status, 400);
    assert.equal((await post({ conversationId: "a".repeat(101), prompt: "Hi" })).status, 400);
    assert.equal((await post({ conversationId: "chat-1", prompt: "   " })).status, 400);
    assert.equal((await del("bad id!")).status, 400);
    assert.equal(invoke.mock.callCount(), 0);
  });

  test("provider failure and empty output return 502 and leave history unchanged", async (t) => {
    let call = 0;
    const invoke = t.mock.fn(async () => {
      call += 1;
      if (call === 1) return new AIMessage("First reply");
      if (call === 2) throw new Error("secret upstream failure");
      return new AIMessage("   ");
    });
    const { post, memory } = await startTestServer(t, invoke);

    assert.equal((await post({ conversationId: "chat-1", prompt: "Turn 1" })).status, 200);
    assert.equal(memory.getHistory("chat-1").length, 2);

    const fail = await post({ conversationId: "chat-1", prompt: "Turn 2 fails" });
    assert.equal(fail.status, 502);
    assert.ok(!fail.data.error.includes("secret upstream"));
    assert.equal(memory.getHistory("chat-1").length, 2);

    const empty = await post({ conversationId: "chat-1", prompt: "Turn 3 empty" });
    assert.equal(empty.status, 502);
    assert.equal(memory.getHistory("chat-1").length, 2);
  });
});
