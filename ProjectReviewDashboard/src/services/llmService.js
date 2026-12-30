import { ProviderError } from "../utils/errors.js";

function extractCleanText(message) {
  if (!message) return "";
  if (typeof message.text === "string") return message.text.trim();
  if (typeof message.content === "string") return message.content.trim();
  return "";
}

export async function invokePlainText(llm, { systemPrompt, userPayload, maxLength = 50000 }) {
  if (!llm || typeof llm.invoke !== "function") {
    throw new ProviderError("AI model client is not configured.");
  }

  let message;
  try {
    message = await llm.invoke(
      [
        ["system", systemPrompt],
        ["human", userPayload],
      ],
      { signal: AbortSignal.timeout(60_000) }
    );
  } catch {
    throw new ProviderError();
  }

  const text = extractCleanText(message);
  if (!text) {
    throw new ProviderError("AI model returned an empty draft review. Please try again.");
  }
  if (text.length > maxLength) {
    throw new ProviderError("AI model returned a draft exceeding the maximum allowed length.");
  }
  return text;
}
