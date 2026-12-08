# Smart Expense Assistant

This local Express service answers questions about one simulated month of INR expenses. JavaScript totals the ledger in paise, ranks categories by amount, and calculates budget shortfalls. A Gemini agent selects the tools and explains their results.

From this directory, run `npm ci` with Node.js 22 or newer. On a fresh checkout, copy `.env.example` to `.env` and configure `GEMINI_API_KEY` and `GEMINI_MODEL`. Run `npm start` and open http://127.0.0.1:3004/ for an example.

Send JSON to `POST /expenses/chat` with `Content-Type: application/json`.

```json
{"prompt":"Where am I spending the most money and how much budget is left?"}
```

Success returns a single `response` string. Invalid input returns HTTP 400. Upstream failure returns HTTP 502. The console logs each tool execution with its arguments.

## Record an expense

To authorize a write, supply the category, exact INR amount and a unique request ID alongside the prompt. Example:

```json
{
  "prompt": "Record INR 125.50 for food.",
  "authorizeExpense": {"category": "food", "amount": 125.50, "requestId": "lunch-001"}
}
```

The server binds approval to this request. The write tool checks the category and amount before recording anything. Use the same request ID when retrying the same purchase, including after a timeout. Use a new ID for a separate purchase. The local ledger is shared by requests to this server. All changes and request IDs reset on restart.

## Verify

Run `npm test` for deterministic calculations and write-authorization checks. Import `expenses.postman_collection.json` into Postman to run the live scenarios. The collection expects a fresh starter ledger and sends read-only questions. Check the server logs for both the breakdown and budget calls on the combined question.
