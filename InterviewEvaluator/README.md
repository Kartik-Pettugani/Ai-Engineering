# AI Interview Feedback System

Run the following from `InterviewEvaluator` with Node.js 22 or newer. On a fresh checkout, run `npm ci`, copy `.env.example` to `.env`, and set `GEMINI_API_KEY` and `GEMINI_MODEL` for your Google account.

```sh
npm run check:gemini
npm test
npm start
```

Open http://127.0.0.1:3001/ for usage instructions. To evaluate an answer, send a JSON request to `POST /interview/evaluate` with the header `Content-Type: application/json`.

```json
{
  "topic": "JavaScript",
  "difficulty": "beginner",
  "question": "What is a closure in JavaScript?",
  "candidateAnswer": "A closure is when a function is inside another function.",
  "referenceAnswer": "A closure lets a function retain access to its defining lexical environment."
}
```

The first four fields are required. The optional reference answer provides a comparison for the evaluator. Every supplied field listed above must be a non-empty string. The response contains a single `response` string with the score, verdict, strengths, missing concepts, improved answer and a follow-up question. Invalid input returns HTTP 400. A provider failure or unusable evaluation returns HTTP 502.

Import `interview.postman_collection.json` into Postman and run the collection against the running API. It compares five answers to the same closure question, exercises the reference answer and checks empty input. Scores are illustrative. Review the explanations as well as the score bands. The offline tests use a simulated model and require no key.
