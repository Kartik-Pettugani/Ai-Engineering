import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, test } from "node:test";
import { AIMessage } from "langchain";
import { createApp } from "../src/app.js";
import { addUtcDays, calculateStudyWindow } from "../src/utils/dates.js";

function makeId(counter) {
  return counter.toString(16).padStart(24, "0");
}

function createInMemoryStores() {
  let seq = 1;
  const goals = new Map();
  const plans = new Map();

  const StudyGoal = {
    find() {
      return {
        sort: async () => [...goals.values()].sort((a, b) => b.createdAt - a.createdAt),
      };
    },
    async findById(id) {
      return goals.get(String(id)) ?? null;
    },
    async create(data) {
      const now = new Date(Date.now() + seq * 10);
      const doc = {
        _id: makeId(seq++),
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      goals.set(doc._id, doc);
      return doc;
    },
    async findByIdAndUpdate(id, update) {
      const existing = goals.get(String(id));
      if (!existing) return null;
      const updated = {
        ...existing,
        ...update,
        updatedAt: new Date(existing.updatedAt.getTime() + 1000),
      };
      goals.set(String(id), updated);
      return updated;
    },
    async findByIdAndDelete(id) {
      const existing = goals.get(String(id));
      if (!existing) return null;
      goals.delete(String(id));
      return existing;
    },
  };

  const StudyPlan = {
    find(filter = {}) {
      return {
        sort: async () =>
          [...plans.values()]
            .filter((p) => !filter.goalId || String(p.goalId) === String(filter.goalId))
            .sort((a, b) => b.createdAt - a.createdAt),
      };
    },
    async findOne(filter = {}) {
      if (filter.previewId) {
        return [...plans.values()].find((p) => p.previewId === filter.previewId) ?? null;
      }
      return null;
    },
    async create(data) {
      if (data.previewId && [...plans.values()].some((p) => p.previewId === data.previewId)) {
        const err = new Error("duplicate");
        err.code = 11000;
        throw err;
      }
      const now = new Date();
      const doc = { _id: makeId(seq++), ...data, createdAt: now, updatedAt: now };
      plans.set(doc._id, doc);
      return doc;
    },
    _count: () => plans.size,
  };

  return { StudyGoal, StudyPlan };
}

const FIXED_NOW = new Date("2026-12-30T08:00:00.000Z");

async function startTestServer(t, { invoke, stores = createInMemoryStores(), now = () => FIXED_NOW }) {
  const server = createApp({
    llm: { invoke },
    StudyGoal: stores.StudyGoal,
    StudyPlan: stores.StudyPlan,
    now,
  }).listen(0, "127.0.0.1");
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
  return { req, stores };
}

describe("deterministic calendar-day calculations", () => {
  test("four days after today at 1.5h/day gives 5 inclusive days and 7.5 hours", () => {
    const deadline = addUtcDays(FIXED_NOW, 4);
    const window = calculateStudyWindow(deadline, 1.5, FIXED_NOW);
    assert.equal(window.days, 5);
    assert.equal(window.availableHours, 7.5);
  });

  test("deadline today gives a 1-day plan", () => {
    const window = calculateStudyWindow(FIXED_NOW, 2, FIXED_NOW);
    assert.equal(window.days, 1);
    assert.equal(window.availableHours, 2);
  });

  test("rejects past deadlines and plans exceeding 30 days", () => {
    assert.throws(() => calculateStudyWindow(addUtcDays(FIXED_NOW, -1), 1.5, FIXED_NOW), /past/i);
    assert.throws(() => calculateStudyWindow(addUtcDays(FIXED_NOW, 30), 1.5, FIXED_NOW), /30 days/i);
  });
});

describe("StudyPlanGenerator API acceptance tests", () => {
  test("preview and regenerate do not persist; ignores client-supplied hours/deadline", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Day 1: Hooks (1.5h)\nDay 2: Routing (1.5h)"));
    const { req, stores } = await startTestServer(t, { invoke });

    const goal = await stores.StudyGoal.create({
      title: "React Goal",
      topics: ["Hooks", "Routing", "Redux"],
      deadline: addUtcDays(FIXED_NOW, 4),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    });

    const p1 = await req("/api/plans/preview", "POST", {
      goalId: goal._id,
      hoursPerDay: 99,
      deadline: "2099-01-01",
    });
    assert.equal(p1.status, 200);
    assert.equal(p1.data.days, 5);
    assert.equal(p1.data.availableHours, 7.5);
    assert.equal(p1.data.goalVersion, goal.updatedAt.toISOString());
    assert.equal(stores.StudyPlan._count(), 0);

    const p2 = await req("/api/plans/preview", "POST", { goalId: goal._id });
    assert.equal(p2.status, 200);
    assert.equal(stores.StudyPlan._count(), 0);
    assert.equal(invoke.mock.callCount(), 2);

    const [systemMsg, humanMsg] = invoke.mock.calls[0].arguments[0];
    assert.equal(systemMsg[0], "system");
    const payload = JSON.parse(humanMsg[1]);
    assert.equal(payload.hoursPerDay, 1.5);
    assert.equal(payload.totalDays, 5);
    assert.equal(payload.totalAvailableHours, 7.5);
  });

  test("confirm saves approved draft without calling model again; duplicate previewId returns 409", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Day 1: Hooks practice & review (1.5h)"));
    const { req, stores } = await startTestServer(t, { invoke });

    const goal = await stores.StudyGoal.create({
      title: "React Goal",
      topics: ["Hooks"],
      deadline: FIXED_NOW,
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    });

    const preview = await req("/api/plans/preview", "POST", { goalId: goal._id });
    assert.equal(preview.status, 200);
    assert.equal(invoke.mock.callCount(), 1);

    const confirm = await req("/api/plans/confirm", "POST", {
      goalId: goal._id,
      goalVersion: preview.data.goalVersion,
      previewId: preview.data.previewId,
      generatedPlan: preview.data.generatedPlan + "\nExtra note by student",
    });
    assert.equal(confirm.status, 201);
    assert.equal(confirm.data.source, "ai");
    assert.equal(confirm.data.goalId, goal._id);
    assert.equal(invoke.mock.callCount(), 1);
    assert.equal(stores.StudyPlan._count(), 1);

    const duplicate = await req("/api/plans/confirm", "POST", {
      goalId: goal._id,
      goalVersion: preview.data.goalVersion,
      previewId: preview.data.previewId,
      generatedPlan: preview.data.generatedPlan,
    });
    assert.equal(duplicate.status, 409);
    assert.equal(stores.StudyPlan._count(), 1);
  });

  test("editing goal after preview makes confirmation return 409", async (t) => {
    const invoke = t.mock.fn(async () => new AIMessage("Day 1: Study Hooks"));
    const { req, stores } = await startTestServer(t, { invoke });

    const goal = await stores.StudyGoal.create({
      title: "React Goal",
      topics: ["Hooks"],
      deadline: addUtcDays(FIXED_NOW, 4),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
    });

    const preview = await req("/api/plans/preview", "POST", { goalId: goal._id });
    assert.equal(preview.status, 200);

    const updated = await req(`/api/goals/${goal._id}`, "PATCH", { hoursPerDay: 3 });
    assert.equal(updated.status, 200);

    const confirm = await req("/api/plans/confirm", "POST", {
      goalId: goal._id,
      goalVersion: preview.data.goalVersion,
      generatedPlan: preview.data.generatedPlan,
    });
    assert.equal(confirm.status, 409);
    assert.equal(stores.StudyPlan._count(), 0);
  });

  test("past deadline / >30 days return 400 with zero model calls", async (t) => {
    const invoke = t.mock.fn();
    const { req, stores } = await startTestServer(t, { invoke });

    const pastGoal = await stores.StudyGoal.create({
      title: "Expired",
      topics: ["Hooks"],
      deadline: addUtcDays(FIXED_NOW, -2),
      hoursPerDay: 1,
      proficiency: "Beginner",
    });
    const tooLong = await stores.StudyGoal.create({
      title: "Too Far",
      topics: ["Hooks"],
      deadline: addUtcDays(FIXED_NOW, 40),
      hoursPerDay: 1,
      proficiency: "Beginner",
    });

    assert.equal((await req("/api/plans/preview", "POST", { goalId: pastGoal._id })).status, 400);
    assert.equal((await req("/api/plans/preview", "POST", { goalId: tooLong._id })).status, 400);
    assert.equal(invoke.mock.callCount(), 0);
  });

  test("invalid ObjectId returns 400, unknown ID returns 404, blank/oversized confirm text returns 400", async (t) => {
    const invoke = t.mock.fn();
    const { req, stores } = await startTestServer(t, { invoke });

    assert.equal((await req("/api/plans/preview", "POST", { goalId: "bad-id" })).status, 400);
    assert.equal((await req("/api/plans/preview", "POST", { goalId: "0".repeat(24) })).status, 404);

    const goal = await stores.StudyGoal.create({
      title: "Valid",
      topics: ["Hooks"],
      deadline: FIXED_NOW,
      hoursPerDay: 1,
      proficiency: "Beginner",
    });

    assert.equal(
      (await req("/api/plans/confirm", "POST", {
        goalId: goal._id,
        goalVersion: goal.updatedAt.toISOString(),
        generatedPlan: "   ",
      })).status,
      400
    );
    assert.equal(
      (await req("/api/plans/confirm", "POST", {
        goalId: goal._id,
        goalVersion: goal.updatedAt.toISOString(),
        generatedPlan: "x".repeat(50001),
      })).status,
      400
    );
    assert.equal(invoke.mock.callCount(), 0);
  });

  test("empty model output and provider failures return 502 with no saved plan", async (t) => {
    let call = 0;
    const invoke = t.mock.fn(async () => {
      call += 1;
      if (call === 1) return new AIMessage("   ");
      throw new Error("secret upstream stack");
    });
    const { req, stores } = await startTestServer(t, { invoke });

    const goal = await stores.StudyGoal.create({
      title: "Valid",
      topics: ["Hooks"],
      deadline: FIXED_NOW,
      hoursPerDay: 1,
      proficiency: "Beginner",
    });

    const emptyRes = await req("/api/plans/preview", "POST", { goalId: goal._id });
    assert.equal(emptyRes.status, 502);
    const errRes = await req("/api/plans/preview", "POST", { goalId: goal._id });
    assert.equal(errRes.status, 502);
    assert.ok(!errRes.data.error.includes("secret upstream stack"));
    assert.equal(stores.StudyPlan._count(), 0);
  });
});
