import dotenv from "dotenv";
import { ChatGoogle } from "@langchain/google";

export function createModel() {
  dotenv.config({ quiet: true });
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) {
    throw new Error("Configure GEMINI_API_KEY and GEMINI_MODEL in .env.");
  }
  return new ChatGoogle({ model, apiKey, temperature: 0.25, maxRetries: 1 });
}
