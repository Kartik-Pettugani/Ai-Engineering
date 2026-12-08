import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { supportInstructions } from "./policy.js";

export function connectGemini() {
  dotenv.config({ quiet: true });
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) {
    throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL in .env before starting.");
  }
  const client = new GoogleGenAI({ apiKey, httpOptions: { timeout: 30000 } });
  return { client, model };
}

export function createDraftReply({ client, model }) {
  return async ({ customerName, complaint, tone }) => {
    const result = await client.models.generateContent({
      model,
      contents: JSON.stringify({ customerName, complaint }),
      config: { systemInstruction: supportInstructions(tone) },
    });
    const text = result.text?.trim();
    if (!text || result.candidates?.[0]?.finishReason !== "STOP") {
      throw new Error("Gemini did not return a complete reply.");
    }
    return text;
  };
}
