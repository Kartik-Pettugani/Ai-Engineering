# AI Career Research Assistant

From `CareerResearch`, run `npm ci` using Node.js 22 or newer. On a fresh checkout copy `.env.example` to `.env`. Set `GEMINI_API_KEY`, `GEMINI_MODEL` and `TAVILY_API_KEY` locally. Start with `npm start` and visit http://127.0.0.1:3002/ for a request example.

## Analyze a profile

Send JSON to `POST /career/analyze`:

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 4
}
```

An empty skills list is valid. The optional duration defaults to four weeks and accepts whole numbers from 1 to 52. A successful response has one `response` string containing the final report. It covers market observations, current strengths, prioritized gaps, weekly deliverables, project suggestions and retrieved sources.

The LangChain agent uses a reusable Gemini client and Tavily Search. Tavily returns up to five general-search results per query with a one-year search filter. The report checker reads the current invocation's tool messages, verifies that listed URLs appeared in results with text, and checks sections and week numbering. URL matching establishes provenance; a reader still needs to judge whether the source supports a claim.

Missing or invalid fields return HTTP 400. Missing provider configuration returns HTTP 503. Skipped searches, unusable evidence or unverified citations yield a disclosure in the response string. Other agent failures or incomplete reports return HTTP 502.

## Verify

Run `npm test` for offline tests covering validation, tool-result handling, source provenance, search failure and roadmap duration. Import `career.postman_collection.json` into Postman and run it against the local server with both keys configured. The research cases expect a complete report, so a disclosure is visible as a failed research check. Compare the two backend locations and open cited pages to review their skill and location evidence.
