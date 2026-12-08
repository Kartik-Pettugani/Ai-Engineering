import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createLedger } from "../src/ledger.js";
import { expenseTools } from "../src/assistant.js";
import { createApp } from "../src/app.js";

test("starter totals, rankings, remaining balance and proposed purchase", () => {
  const ledger = createLedger();
  assert.deepEqual(ledger.breakdown(), { amounts: { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 }, highestCategories: ["shopping"] });
  assert.deepEqual(ledger.category(" FOOD "), { category: "food", found: true, amount: 2200 });
  assert.deepEqual(ledger.category("rent"), { category: "rent", found: false });
  assert.equal(ledger.total().total, 13500);
  assert.deepEqual(ledger.status(8000), { budget: 20000, total: 13500, remaining: 6500, proposedAmount: 8000, remainingAfterPurchase: -1500, exceedsBudgetBy: 1500 });
  assert.equal(ledger.status().remaining, 6500);
});

test("empty, tied and over-budget ledgers", () => {
  const empty = createLedger([], 10);
  assert.deepEqual(empty.breakdown(), { amounts: {}, highestCategories: [] });
  assert.equal(empty.total().total, 0);
  const tied = createLedger([{ id: 1, category: "food", amount: 6.30 }, { id: 2, category: "travel", amount: 6.30 }], 10);
  assert.deepEqual(tied.breakdown().highestCategories, ["food", "travel"]);
  assert.equal(tied.status().remaining, -2.60);
  assert.equal(tied.status(0.20).exceedsBudgetBy, 2.80);
});

test("HTTP validates before invocation and writes only a matching authorized expense once", async t => {
  const ledger = createLedger();
  const add = expenseTools(ledger).find(tool => tool.name === "add_expense");
  const invoke = t.mock.fn(async () => {
    const text = await add.invoke({ category: "food", amount: 10.25 });
    return { messages: [{ type: "tool", name: add.name, text }, { type: "ai", text: "Expense recorded." }] };
  });
  const server = createApp({ invoke }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const send = body => fetch(`http://127.0.0.1:${server.address().port}/expenses/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const prompt = "Add INR 10.25 for food.";
  const approval = { category: "Food", amount: 10.25, requestId: "expense-1" };
  for (const bad of [{ prompt: 5 }, { prompt: " " }, { prompt, authorizeExpense: { ...approval, amount: -10 } }, { prompt, authorizeExpense: { ...approval, amount: 1.001 } }]) assert.equal((await send(bad)).status, 400);
  assert.equal(invoke.mock.callCount(), 0);
  for (const authorizeExpense of [undefined, { ...approval, amount: 11 }, { ...approval, category: "travel" }]) {
    const res = await send({ prompt, authorizeExpense });
    assert.match((await res.json()).response, /approval/i);
  }
  assert.equal(ledger.total().total, 13500);
  for (let i = 0; i < 2; i++) {
    const response = await send({ prompt, authorizeExpense: approval });
    assert.deepEqual(await response.json(), { response: "Expense recorded." });
  }
  assert.equal(ledger.total().total, 13510.25);
  await assert.rejects(add.invoke({ category: "food", amount: 0 }));
});
