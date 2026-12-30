# Personalized AI Study Plan Generator

Week 2, Assignment 01 — A MERN + LangChain Gemini application for previewing, editing, and confirming personalized day-wise study plans before persisting them to MongoDB.

> **Note:** The repository did not include a pre-existing `StudyPilot` project, so this standalone app implements the complete `StudyGoal` and `StudyPlan` models, seed data, preview/confirm API, and React UI following the same repository conventions.

## Architecture: AI vs deterministic code

- **JavaScript / Express / MongoDB enforces:** Input validation, ObjectId checks, inclusive UTC calendar-day math (`days = diff + 1`), rejecting past deadlines or durations over 30 days before invoking the model, fetching authoritative goal fields from MongoDB (never trusting client-supplied hours/deadline), optimistic version locking (`goalVersion` compared against `updatedAt` returning HTTP 409 on stale previews), optional `previewId` idempotency against duplicate confirms, blank/50,000-character limits, and persistence strictly on explicit confirm.
- **Gemini model does:** Synthesizes a plain-text, day-wise schedule with practice and revision tailored to the saved topics, proficiency, and time budget. Prompt instructions alone cannot enforce hard deadlines, save rules, or version checks.

## Setup

Use Node.js 22+ and a running MongoDB instance.

```sh
cd StudyPlanGenerator
npm install
copy .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `MONGODB_URI`, and `PORT` (default `3006`) in `.env`.

```sh
npm run seed
npm run build
npm start
```

Open `http://127.0.0.1:3006/`. For frontend hot-reload during development, run `npm run dev:api` and `npm run dev:ui` in separate terminals.

## API Contract

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Service health check | `200` |
| `GET` | `/api/goals` | List study goals | `200`, `500` |
| `POST` | `/api/goals` | Create a validated study goal | `201`, `400`, `500` |
| `PATCH` | `/api/goals/:id` | Update a goal (bumps `updatedAt`, invalidating prior previews) | `200`, `400`, `404`, `500` |
| `DELETE` | `/api/goals/:id` | Delete a study goal | `200`, `400`, `404`, `500` |
| `GET` | `/api/plans?goalId=...` | List saved study plans | `200`, `400`, `500` |
| `POST` | `/api/plans/preview` | Generate a non-persisted preview from DB goal `{ "goalId": "..." }` | `200`, `400`, `404`, `502`, `500` |
| `POST` | `/api/plans/confirm` | Persist student-approved editable draft `{ "goalId", "goalVersion", "generatedPlan", "previewId?" }` | `201`, `400`, `404`, `409`, `500` |

## Verification

Run the offline automated test suite (no API key or running MongoDB required):

```sh
npm test
```

Covered scenarios include:
1. Goal 4 days after today at 1.5h/day computes 5 inclusive UTC days and 7.5 hours.
2. Deadline today produces a 1-day plan.
3. Past deadlines and plans > 30 days return HTTP 400 with zero model calls.
4. Preview and regenerate ignore client-supplied hours/deadline and create zero `StudyPlan` documents.
5. Confirm saves an editable draft with `source: "ai"` without re-invoking the model; duplicate `previewId` returns HTTP 409 (bonus).
6. Editing a goal after preview returns HTTP 409 on confirm.
7. Invalid ObjectId returns HTTP 400; unknown goal ID returns HTTP 404; blank or >50,000-char text returns HTTP 400.
8. Empty model output and upstream provider errors return HTTP 502 with generic error messages and no saved document.
