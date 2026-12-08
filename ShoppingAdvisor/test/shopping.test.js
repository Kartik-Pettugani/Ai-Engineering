import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { calculateBundle, checkStock, filterProducts, searchProduct } from "../src/catalogue.js";
import { respond, storeTools } from "../src/advisor.js";
import { createApp } from "../src/app.js";

test("catalogue lookup, inclusive filters and stock", () => {
  assert.equal(searchProduct({ productName: "  MACBOOK   AIR " }).price, 90000);
  assert.equal(searchProduct({ productName: "Unknown" }).found, false);
  assert.equal(checkStock({ productName: "Dell Inspiron" }).available, false);
  const matching = filterProducts({ category: "Laptops", maxPrice: 60000 });
  assert.deepEqual(matching.map(p => p.name), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.deepEqual(filterProducts({ category: "laptop", maxPrice: 60000, minRamGB: 16 }).filter(p => p.stock > 0).map(p => p.name), ["ASUS Vivobook"]);
  for (const category of ["laptop", "accessories"]) assert.deepEqual(filterProducts({ category, minRamGB: 32 }), []);
});

test("bundles account for repeated items, exact budget, unknown names and unavailable quantities", () => {
  const items = [{ productName: "ASUS Vivobook", quantity: 1 }, { productName: "Mechanical Keyboard", quantity: 1 }, { productName: "Logitech Mouse", quantity: 1 }];
  const result = calculateBundle({ items, budget: 60000 });
  assert.deepEqual([result.total, result.balance, result.available, result.withinBudget], [60000, 0, true, true]);
  assert.equal(calculateBundle({ items, budget: 59999 }).withinBudget, false);
  assert.equal(calculateBundle({ items: [{ productName: "Unknown", quantity: 1 }] }).found, false);
  assert.equal(calculateBundle({ items: Array(2).fill({ productName: "ASUS Vivobook", quantity: 3 }) }).available, false);
});

test("the actual tools validate their inputs", async () => {
  const [search, filter, stock, bundle] = storeTools;
  assert.equal(JSON.parse(await search.invoke({ productName: " MacBook Air " })).price, 90000);
  assert.equal(JSON.parse(await stock.invoke({ productName: "Dell Inspiron" })).stock, 0);
  assert.deepEqual(JSON.parse(await filter.invoke({ category: "laptop", maxPrice: 0 })), []);
  for (const input of [{ maxPrice: -1 }, { maxPrice: Infinity }, { minRamGB: 0 }]) await assert.rejects(filter.invoke({ category: "laptop", ...input }));
  for (const quantity of [0, 1.5, -1]) await assert.rejects(bundle.invoke({ items: [{ productName: "Logitech Mouse", quantity }] }));
});

test("only final text and retrieved source URLs are returned", async () => {
  const run = (messages, text) => respond({ invoke: async () => ({ messages: [...messages, { type: "ai", text }] }) }, "Compare prices");
  const url = "https://example.org/offer";
  const search = results => ({ type: "tool", name: "tavily_search", text: JSON.stringify({ results }) });
  const trace = [search([{ ref: "web-ab12", url }])];
  assert.equal(await run(trace, "A different variant [web-ab12]"), "A different variant " + url);
  const grouped = [search([{ ref: "web-ab12", url }, { ref: "web-cd34", url: url + "/two" }])];
  assert.equal(await run(grouped, "Listings [web-ab12, web-cd34]"), "Listings " + url + ", " + url + "/two");
  assert.equal(await run([{ type: "tool", name: "tavily_search", text: '{"storeOnly":true}' }], "INR 90,000"), "INR 90,000");
  assert.match(await run([search([])], "Unverified offer"), /couldn't verify/);
  await assert.rejects(run(trace, "Offer [web-dead]"));
  await assert.rejects(run(trace, "Offer https://invented.example [web-ab12]"));
  assert.equal(await run([], "An OS manages hardware."), "An OS manages hardware.");
  await assert.rejects(run([], "  "));
});

test("invalid requests return HTTP 400 before invoking the agent; upstream errors return 502", async t => {
  const invoke = t.mock.fn(async () => { throw new Error("private details"); });
  const server = createApp({ invoke }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/shopping/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body,
  });
  for (const body of ["{", "{}", '{"prompt":42}', '{"prompt":"  "}']) assert.equal((await post(body)).status, 400);
  assert.equal(invoke.mock.callCount(), 0);
  const response = await post('{"prompt":"Suggest a laptop."}');
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "Unable to generate a shopping reply. Please try again." });
});
