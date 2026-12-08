import dotenv from "dotenv";
import { createAdvisor } from "./advisor.js";
import { createApp } from "./app.js";

dotenv.config({ quiet: true });
const agent = createAdvisor({ apiKey: process.env.GEMINI_API_KEY?.trim(), model: process.env.GEMINI_MODEL?.trim(), tavilyApiKey: process.env.TAVILY_API_KEY?.trim() });
const server = createApp(agent).listen(Number(process.env.PORT || 3005), "127.0.0.1", () => {
  console.log(`Shopping advisor listening on http://127.0.0.1:${server.address().port}`);
});
