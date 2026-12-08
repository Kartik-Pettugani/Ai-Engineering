import { createApp } from "./app.js";
import { createModel } from "./model.js";

const llm = createModel();
const server = createApp(llm).listen(Number(process.env.PORT || 3001), "127.0.0.1", () => {
  console.log(`Interview evaluator listening on http://127.0.0.1:${server.address().port}`);
});
