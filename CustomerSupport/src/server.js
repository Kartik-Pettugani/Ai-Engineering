import { createApp } from "./app.js";
import { connectGemini, createDraftReply } from "./gemini.js";

const draftReply = createDraftReply(connectGemini());
const port = Number(process.env.PORT || 3000);
const server = createApp(draftReply).listen(port, "127.0.0.1", () => {
  console.log(`Support API listening on http://127.0.0.1:${server.address().port}`);
});
