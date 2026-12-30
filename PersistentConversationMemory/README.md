# Persistent AI Conversation History

Week 3, Assignment 03 — Upgrades the `Map`-backed tutor to MongoDB/Mongoose persistence with separate `Conversation` and `Message` models, chronological retrieval with compound index, insert-only title upsert, history GET APIs, and a connected React UI (bonus) that reopens chats after browser refresh or server restart.

## Data models & index

- **`Conversation` (`conversations`):** `_id` (string `conversationId`), `title` (first prompt truncated to 100 characters, set via `$setOnInsert` so later turns retain the original title), `createdAt`, `updatedAt`.
- **`Message` (`messages`):** `_id` (`ObjectId`), `conversationId` (string reference — not an enforced foreign key in MongoDB), `role` (`"user"` | `"assistant"`), `content`, `createdAt`, `updatedAt`.
- **Compound index:** `{ conversationId: 1, createdAt: 1, _id: 1 }` for deterministic chronological history ordering.

## How history is transformed into model messages

1. `getHistory(conversationId)` runs `Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).select("role content -_id").lean()`.
2. Each plain object is mapped into LangChain tuples (`["human", content]` or `["ai", content]`).
3. `buildModelMessages()` places the `system` prompt first, followed by prior turns, followed by the current prompt **exactly once**.
4. Only after a nonempty LLM response succeeds does `saveTurn()` upsert the `Conversation` and persist the `user` and `assistant` `Message` documents sequentially.

## Atomicity & remaining limits

- **Partial-write risk:** Upserting `Conversation` and inserting two `Message` documents without a multi-document transaction is **not atomic**; a crash/error midway could leave metadata without both messages.
- **No authentication/authorization:** `conversationId` partitions data for a local single-user classroom app and does not establish ownership.
- **Concurrent turns:** Simultaneous requests for the same ID can interleave message order.
- **Growing context:** Full history is sent on each request (sliding-window/summarization is reserved for future classes).

## Setup

Use Node.js 22+ and a running MongoDB instance.

```sh
cd PersistentConversationMemory
npm install
copy .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `MONGODB_URI`, and `PORT` (default `3011`) in `.env`.

```sh
npm run seed
npm run build
npm start
```

Open `http://127.0.0.1:3011/`. For dev hot-reload, run `npm run dev:api` and `npm run dev:ui`.

## API Contract

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Service health check | `200` |
| `POST` | `/api/tutor/chat` | `{ "conversationId", "prompt" }` -> `{ "conversationId", "response" }` | `200`, `400`, `502`, `500` |
| `GET` | `/api/conversations` | Array of `{ id, title, updatedAt }` sorted newest first | `200`, `500` |
| `GET` | `/api/conversations/:id/messages` | `{ conversationId, messages: [{ role, content }] }` chronologically | `200`, `400`, `404`, `500` |

## Verification

```sh
npm test
```

Offline tests cover first-turn creation (1 conversation + 2 messages), second-turn title retention (4 messages), simulated backend restart reusing the same ID, cross-conversation isolation, sorting newest-updated first, `404` on unknown IDs, `502` on provider failure (zero writes), and controlled `500` on database failure.
