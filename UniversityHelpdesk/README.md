# AI University Helpdesk

The Express API answers student questions using the six fictional policies in `src/information.js`. A Gemini agent chooses the `get_university_information` tool and can call it for several topics in one request. Each actual lookup writes the topic and whether it matched to the server console.

## Run locally

From `UniversityHelpdesk`, run `npm ci` using Node.js 22 or newer. On a fresh checkout copy `.env.example` to `.env` and set `GEMINI_API_KEY` and `GEMINI_MODEL`. Run `npm start`, then open http://127.0.0.1:3003/ for an example.

Send JSON to `POST /helpdesk/chat` with the `Content-Type: application/json` header.

```json
{"prompt":"When are exams and fees due?"}
```

A successful reply contains one `response` string. For example,

```json
{"response":"End-term examinations begin on December 15. Semester fees are due on December 5."}
```

Unknown topics receive an unavailable-information reply. Invalid or blank prompts return HTTP 400, and upstream failures return a generic HTTP 502.

## Verify

Run `npm test` for offline lookup, schema, grounding, and HTTP checks. Import `helpdesk.postman_collection.json` into Postman and run it against the started server for live tests. For the combined exam and fee question, check the server console for both `examination` and `fees` lookups.
