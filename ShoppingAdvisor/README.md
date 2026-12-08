# Shopping Advisor

From `ShoppingAdvisor`, run `npm ci` with Node.js 22 or newer. On a fresh checkout copy `.env.example` to `.env` and set `GEMINI_API_KEY`, `GEMINI_MODEL` and `TAVILY_API_KEY`. Run `npm start`, then open http://127.0.0.1:3005/ for an example.

Send a JSON body to `POST /shopping/chat` with the `Content-Type: application/json` header.

```json
{"prompt":"Recommend an available laptop with at least 16GB RAM within INR 60,000."}
```

The response contains one `response` string. Invalid input returns HTTP 400. An upstream failure or unusable reply returns HTTP 502.

The agent chooses between store lookup, filtering, stock checks, bundle calculation and Tavily Search. All catalogue amounts are fictional INR prices. The inclusive filter keeps out-of-stock matches visible. The bundle tool accepts product names, positive integer quantities and an optional total budget. It combines repeated selections before checking inventory.

For external comparisons, the agent receives retailer snippets and source references. The API resolves cited references to URLs from that request's search results. Prices and configurations may vary across retailer listings. A missing SKU limits exact comparisons.

Run `npm test` for offline tests. Import `shopping.postman_collection.json` into Postman and run it against the local server for live examples. Review the terminal's tool logs to see which requests use the catalogue, bundle calculator or external search.
