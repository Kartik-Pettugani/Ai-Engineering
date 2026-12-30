import dotenv from "dotenv";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { createModel } from "./config/model.js";

dotenv.config({ quiet: true });

async function start() {
  await connectDatabase();
  const llm = createModel();
  const port = Number(process.env.PORT || 3008);
  const app = createApp({ llm });
  const server = app.listen(port, "127.0.0.1", () => {
    console.log(`ProjectReviewDashboard listening on http://127.0.0.1:${server.address().port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start ProjectReviewDashboard:", error.message);
  process.exit(1);
});
