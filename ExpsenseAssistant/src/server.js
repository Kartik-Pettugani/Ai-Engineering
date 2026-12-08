import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createExpenseAgent } from "./assistant.js";

dotenv.config({ quiet: true });
const agent = createExpenseAgent(process.env.GEMINI_API_KEY?.trim(), process.env.GEMINI_MODEL?.trim());
const server = createApp(agent).listen(Number(process.env.PORT || 3004), "127.0.0.1", () => {
  console.log(`Expense assistant listening on http://127.0.0.1:${server.address().port}`);
});
