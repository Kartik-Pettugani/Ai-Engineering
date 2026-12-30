# Multi-Conversation AI Chat UI

Week 3, Assignment 02 — A React + Express multi-conversation chat interface backed by `Map` RAM memory. Uses `crypto.randomUUID()` once per new chat (in a lazy `useState` initializer and in the New Chat handler, never per request).

## UI state vs server RAM vs LLM input

- **React UI state:** Stores local chat records (`id`, `title`, `messages`) and per-chat pending/error state so switching chats restores transcripts and in-flight responses safely route back to the captured `originatingId`. Refreshing the browser clears this local list (no persistence claimed).
- **Server RAM (`Map`):** Holds the chronological user/assistant pairs keyed by `conversationId`. Restarting the server resets all histories.
- **LLM input:** Built freshly on every turn from the separate `system` prompt, matching prior messages from RAM, and the current prompt exactly once.

## Bonus: Local-only vs Server Delete

- **Delete Local:** Removes the chat record from React state only; the server `Map` still holds history for that UUID.
- **Clear Local + Server:** Removes the chat from React state AND calls `DELETE /api/tutor/conversations/:id`.

## Setup

Use Node.js 22+.

```sh
cd MultiChatFrontend
npm install
copy .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `PORT` (default `3010`) in `.env`.

```sh
npm run build
npm start
```

Open `http://127.0.0.1:3010/`. For dev hot-reload, run `npm run dev:api` and `npm run dev:ui`.

## API Contract

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Service health check | `200` |
| `POST` | `/api/tutor/chat` | `{ "conversationId": "<UUID>", "prompt": "..." }` -> `{ "conversationId", "response" }` | `200`, `400`, `502` |
| `DELETE` | `/api/tutor/conversations/:id` | Clears server RAM history for the specified ID | `204`, `400` |

## Verification

```sh
npm test
```

Offline tests verify repeated UUID turns, isolated Chat A vs Chat B histories, switching back to A, DELETE isolation, 400 validation, and 502 provider error handling.
