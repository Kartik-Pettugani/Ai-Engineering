import { connectGemini } from "../src/gemini.js";

const { client, model } = connectGemini();
try {
  const result = await client.models.generateContent({
    model,
    contents: "Reply with the word hello.",
  });
  if (!result.text?.trim()) throw new Error();
  console.log("Gemini returned text using the configured model.");
} catch {
  console.error("Gemini connectivity check failed. Check the model, key, quota, and network access.");
  process.exitCode = 1;
}
