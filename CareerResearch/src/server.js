import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createResearchAgent } from "./research.js";

dotenv.config({ quiet: true });
const agent = createResearchAgent({
  apiKey: process.env.GEMINI_API_KEY?.trim(),
  model: process.env.GEMINI_MODEL?.trim(),
  tavilyApiKey: process.env.TAVILY_API_KEY?.trim(),
});
const port = Number(process.env.PORT || 3002);
const server = createApp(agent).listen(port, "127.0.0.1", error => {
  if (error) {
    console.error(error.code === "EADDRINUSE"
      ? `Cannot start CareerResearch: port ${port} is already in use. Check http://127.0.0.1:${port}/ for an existing server.`
      : `Cannot start CareerResearch: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Career research API listening on http://127.0.0.1:${server.address().port}`);
});
