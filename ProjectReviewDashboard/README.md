# AI Project Submission Review Dashboard

Week 2, Assignment 03 — A MERN + LangChain Gemini dashboard where an instructor manages rubrics, inspects synthetic project submissions (summary + optional code excerpt), generates draft AI reviews, and explicitly edits/approves feedback before release.

## Architecture: AI suggestions vs application state transitions

- **Gemini model does:** Drafts plain-text, criterion-by-criterion observations grounded strictly in supplied excerpts, explicitly flags insufficient evidence (e.g., when no code excerpt is provided), and suggests actionable improvements. It never claims to have executed code, run tests, or inspected external repositories.
- **JavaScript / Express / MongoDB enforces:** Rubric and submission validation, reference existence checks (404 on missing rubric/submission), keeping authoritative rubric instructions separate from untrusted student submission content, saving AI output strictly as `status: "draft"` (never auto-approved), atomic human approval (`PATCH /api/reviews/:id/approve`) transitioning the review to `approved` and the parent submission to `reviewed`, rejecting repeat approval with HTTP 409, and preserving existing approved reviews when generating additional comparison drafts (bonus).

## Setup

Use Node.js 22+ and a running MongoDB instance.

```sh
cd ProjectReviewDashboard
npm install
copy .env.example .env
```

Set `GEMINI_API_KEY`, `GEMINI_MODEL`, `MONGODB_URI`, and `PORT` (default `3008`) in `.env`.

```sh
npm run seed
npm run build
npm start
```

Open `http://127.0.0.1:3008/`. For dev hot-reload, run `npm run dev:api` and `npm run dev:ui`.

## API Contract

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Service health check | `200` |
| `GET` | `/api/rubrics` | List rubrics | `200`, `500` |
| `POST` | `/api/rubrics` | Create validated rubric | `201`, `400`, `500` |
| `GET` | `/api/submissions` | List submissions | `200`, `500` |
| `POST` | `/api/submissions` | Create submission (verifies rubric exists) | `201`, `400`, `404`, `500` |
| `POST` | `/api/submissions/:id/reviews` | Generate & save unapproved draft review (supports multiple comparison drafts) | `201`, `400`, `404`, `502`, `500` |
| `GET` | `/api/submissions/:id/reviews` | List all drafts and approved reviews | `200`, `400`, `404`, `500` |
| `PATCH` | `/api/reviews/:id/approve` | Save instructor-approved `finalFeedback`, mark approved, set submission `reviewed` | `200`, `400`, `404`, `409`, `500` |

## Verification

```sh
npm test
```

Offline tests verify draft-before-approval lifecycle, separate `draftFeedback` vs `finalFeedback`, repeat approval HTTP 409, second draft without overwriting approved review (bonus), rubric-vs-untrusted-code prompt isolation, summary-only missing-evidence flag, 400/404 guards, and 502 provider failure handling with zero database writes.
