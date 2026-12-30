import { TUTOR_SYSTEM_PROMPT } from "../prompts/tutorPrompt.js";
import { ProviderError } from "../utils/validation.js";

function extractCleanText(message) {
  if (!message) return "";
  if (typeof message.text === "string") return message.text.trim();
  if (typeof message.content === "string") return message.content.trim();
  return "";
}

export function buildModelMessages({ history, prompt, systemPrompt = TUTOR_SYSTEM_PROMPT }) {
  return [
    ["system", systemPrompt],
    ...history.map((msg) => [msg.role === "assistant" ? "ai" : "human", msg.content]),
    ["human", prompt],
  ];
}

export async function generateTutorReply(llm, { history, prompt }) {
  if (!llm || typeof llm.invoke !== "function") {
    throw new ProviderError("Tutor AI model client is not configured.");
  }

  const messages = buildModelMessages({ history, prompt });

  let reply;
  try {
    reply = await llm.invoke(messages, { signal: AbortSignal.timeout(60_000) });
  } catch {
    throw new ProviderError();
  }

  const text = extractCleanText(reply);
  if (!text) {
    throw new ProviderError("Tutor AI returned an empty response. Please try again.");
  }
  return text;
}
