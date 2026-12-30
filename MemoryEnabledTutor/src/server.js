import dotenv from "dotenv";
import { createApp } from "./app.js";
import { createModel } from "./config/model.js";

dotenv.config({ quiet: true });

const llm = createModel();
const port = Number(process.env.PORT || 3009);
const server = createApp({ llm }).listen(port, "127.0.0.1", () => {
  console.log(`MemoryEnabledTutor listening on http://127.0.0.1:${server.address().port}`);
});
