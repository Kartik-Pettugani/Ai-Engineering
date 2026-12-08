# AI Customer Support Assistant

An Express API drafts customer replies using the native Gemini SDK. It sends the four company policies and tone guidance as system instructions. The customer's name and complaint are sent separately as JSON.

## Run locally

Use Node.js 22 or newer. From the `CustomerSupport` directory, run `npm ci`. On a fresh checkout, copy `.env.example` to `.env`. Set `GEMINI_API_KEY` and choose a `GEMINI_MODEL` available to your account. Git ignores the local `.env` file.

```sh
npm run check:gemini
npm start
```

The connectivity check sends a short greeting request. The API listens on port 3000 by default. Use `PORT` to change it.

## Draft a reply

Send a JSON object to `POST /support/reply` with the `Content-Type: application/json` header.

```json
{
  "customerName": "Rahul",
  "complaint": "I received a damaged product yesterday.",
  "tone": "professional"
}
```

All three fields must be non-empty strings. Accepted tones are `professional`, `friendly`, and `apologetic`. A successful response contains only the draft, for example,

```json
{
  "response": "Dear Rahul, I’m sorry your product arrived damaged. It is eligible for replacement after verification. Could you share your order details and a photo of the damage?"
}
```

Invalid input returns HTTP 400 before any model call. A provider failure or an empty or incomplete draft returns HTTP 502 with a generic error message.

## Verify the assignment

Run `npm test` for offline HTTP and SDK-boundary tests. These use a simulated model to check validation, policy and tone context, output extraction, and failure handling.

For live acceptance tests, start the API and import `support.postman_collection.json` into Postman. Set the collection's `baseUrl` if you changed the port, then run the collection. The Validation folder checks rejected requests. The Policy and tone folder sends seven Gemini requests covering damage in all three tones, a late return, an approved refund, a compensation demand, and a shipped cancellation.

Review the generated drafts alongside the automated wording checks. For damage, all three tones should describe replacement after verification. For the compensation demand, check that the entire reply avoids promising a payment.
