import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createHelpdesk } from "./helpdesk.js";

dotenv.config({ quiet: true });
const agent = createHelpdesk(process.env.GEMINI_API_KEY?.trim(), process.env.GEMINI_MODEL?.trim());
const server = createApp(agent).listen(Number(process.env.PORT || 3003), "127.0.0.1", () => {
  console.log(`University helpdesk listening on http://127.0.0.1:${server.address().port}`);
});
