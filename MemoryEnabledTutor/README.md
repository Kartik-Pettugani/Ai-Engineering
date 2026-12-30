# Memory-Enabled Coding Tutor

Week 3, Assignment 01 — Demonstrates why application-managed conversation history is required across three stages: stateless (`statelessMemory.js`), unsafe shared global array (`sharedArrayMemory.js`), and isolated `Map`-keyed memory (`mapMemoryService.js`, used by the Express API).

## Setup

Use Node.js 22+.

```sh
cd MemoryEnabledTutor
npm install
copy .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `PORT` (default `3009`) in `.env`.

```sh
npm run demo:stages
npm test
npm start
```

## API Contract

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Service health check | `200` |
| `POST` | `/api/tutor/chat` | `{ "conversationId": "chat-1", "prompt": "..." }` -> `{ "conversationId", "response" }` | `200`, `400`, `502` |
| `DELETE` | `/api/tutor/conversations/:id` | Clears the specified in-memory conversation only | `204`, `400` |

## Message assembly & safety

Each call invokes LangChain with:
1. Separate `system` tutor prompt
2. Matching prior `human` / `ai` messages in chronological order
3. Current `human` prompt (added **once**; stored only after generation succeeds)

## Remaining limitations

- **RAM lifetime:** All `Map` histories disappear on server restart.
- **No authentication/authorization:** `conversationId` partitions history for a local single-user app; it does not prove ownership.
- **Concurrent turns:** Overlapping requests for the same ID can interleave history order.
- **Growing context:** Unbounded histories are sent in full until sliding-window/summarization is introduced in later classes.
