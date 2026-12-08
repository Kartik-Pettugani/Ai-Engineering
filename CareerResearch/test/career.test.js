import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { AIMessage } from "langchain";
import { TavilySearch } from "@langchain/tavily";
import { analyze } from "../src/research.js";
import { createApp } from "../src/app.js";

const profile = { targetRole: "Frontend Developer", experienceLevel: "Fresher", location: "India", currentSkills: ["React"], weeksAvailable: 2 };
const url = "https://example.org/sample";
const report = [
  "Market requirements", "This sample mentions React [1].", "Existing strengths", "React",
  "Skill gaps and priorities", "Practise component testing.", "Learning roadmap",
  "Week 1: Build an accessible form.", "Week 2: Test the form.", "Project recommendations",
  "Build and test a signup flow.", "Sources", "[1] " + url,
].join("\n");

// Exercise the installed Tavily tool's output serialization without a network request.
async function searchTrace(rawResults) {
  const tool = new TavilySearch({ apiWrapper: { rawResults } });
  return tool.invoke({ type: "tool_call", id: "one", name: tool.name, args: { query: "Frontend India recent React requirements" } });
}
function agentWith(messages) {
  return { invoke: async () => ({ messages }) };
}

test("returns the final agent text when its citations match retrieved snippets", async () => {
  const hit = await searchTrace(async () => ({ results: [{ url, content: "Frontend Developer in India: React." }] }));
  assert.equal(await analyze(agentWith([hit, new AIMessage(report)]), profile), report);
  for (const invalid of [report.replace(url, "https://invented.example/"), report.replace("[1].", "[2].")]) {
    assert.match(await analyze(agentWith([hit, new AIMessage(invalid)]), profile), /insufficient evidence/i);
  }
  await assert.rejects(analyze(agentWith([hit, new AIMessage(report.replace("Week 2:", "Week 3:"))]), profile));
});

test("skipped search, empty results and failed search disclose the lack of evidence", async () => {
  const empty = await searchTrace(async () => ({ results: [] }));
  const failed = await searchTrace(async () => { throw new Error("private provider error"); });
  for (const trace of [[], [empty], [failed]]) {
    assert.match(await analyze(agentWith([...trace, new AIMessage(report)]), profile), /^Search provided insufficient evidence/);
  }
});

test("validates profiles before invocation and passes normalized location, skills and duration", async t => {
  const invoke = t.mock.fn(async () => ({ messages: [] }));
  const server = createApp({ invoke }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/career/analyze`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  for (const invalid of [{ targetRole: undefined }, { experienceLevel: " " }, { location: 2 }, { currentSkills: null }, { currentSkills: [2] }, { currentSkills: [" "] }, { weeksAvailable: null }, { weeksAvailable: 0 }, { weeksAvailable: 1.5 }, { weeksAvailable: 53 }]) {
    assert.equal((await post({ ...profile, ...invalid })).status, 400);
  }
  assert.equal(invoke.mock.callCount(), 0);
  for (const weeksAvailable of [undefined, 2]) {
    const result = await post({ ...profile, weeksAvailable, location: " Germany ", currentSkills: [] });
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(await result.json()), ["response"]);
    const input = JSON.parse(invoke.mock.calls.at(-1).arguments[0].messages[0].content);
    assert.equal(input.location, "Germany");
    assert.equal(input.weeksAvailable, weeksAvailable ?? 4);
    assert.deepEqual(input.currentSkills, []);
  }
});
