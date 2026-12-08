import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { AIMessage, ToolMessage } from "langchain";
import { createApp } from "../src/app.js";
import { answer } from "../src/helpdesk.js";
import { informationTool, lookup } from "../src/information.js";

test("lookup normalizes topics and the actual tool validates its arguments", async () => {
  const record = lookup(" Library ");
  assert.equal(record.information, "The library is open from 8 AM to 10 PM.");
  assert.deepEqual(lookup("Wi-Fi"), { found: false, topic: "wi-fi" });
  assert.deepEqual(JSON.parse(await informationTool.invoke({ topic: " LIBRARY " })), record);
  assert.deepEqual(JSON.parse(await informationTool.invoke({ topic: "Wi-Fi" })), lookup("Wi-Fi"));
  for (const topic of [12, "  "]) await assert.rejects(informationTool.invoke({ topic }));
});

test("only the final reply is returned when a policy was retrieved", async () => {
  const final = new AIMessage("The library closes at 10 PM.");
  const run = messages => answer({ invoke: async () => ({ messages }) }, "Closing time?");
  const toolResult = topic => new ToolMessage({ tool_call_id: "lookup", name: informationTool.name, content: JSON.stringify(lookup(topic)) });
  assert.equal(await run([toolResult("library"), final]), final.text);
  assert.match(await run([final]), /unavailable/);
  assert.match(await run([toolResult("housing"), final]), /unavailable/);
  await assert.rejects(run([toolResult("library"), new AIMessage("")]));
});

test("rejects invalid HTTP requests before invocation and hides upstream errors", async t => {
  const invoke = t.mock.fn(async () => { throw new Error("private upstream error"); });
  const server = createApp({ invoke }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/helpdesk/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body,
  });
  for (const body of ["{", "{}", '{"prompt":null}', '{"prompt":5}', '{"prompt":"  "}']) {
    assert.equal((await post(body)).status, 400);
  }
  assert.equal(invoke.mock.callCount(), 0);
  const result = await post('{"prompt":"When are exams?"}');
  assert.equal(result.status, 502);
  assert.deepEqual(await result.json(), { error: "Unable to generate a helpdesk reply. Please try again." });
});
