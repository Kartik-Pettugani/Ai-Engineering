import { createModel } from "../src/model.js";

const llm = createModel();
try {
  const reply = await llm.invoke("Say hello.", { signal: AbortSignal.timeout(60000) });
  if (!reply.text.trim()) throw new Error();
  console.log("Gemini returned a text message through LangChain.");
} catch {
  console.error("Gemini check failed. Check the connection, model, key and quota.");
  process.exitCode = 1;
}
