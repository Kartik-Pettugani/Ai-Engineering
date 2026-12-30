export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export class ProviderError extends Error {
  constructor(message = "Tutor AI service is temporarily unavailable. Please try again.") {
    super(message);
    this.name = "ProviderError";
  }
}

export const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
export const MAX_PROMPT_LENGTH = 20000;

export function validateConversationId(value) {
  if (typeof value !== "string" || !CONVERSATION_ID_PATTERN.test(value)) {
    throw new HttpError(
      400,
      "conversationId must be 1-100 characters using only letters, digits, hyphens, or underscores."
    );
  }
  return value;
}

export function validateChatRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const conversationId = validateConversationId(body.conversationId);
  if (typeof body.prompt !== "string" || !body.prompt.trim()) {
    throw new HttpError(400, "prompt must be a non-empty string.");
  }
  const prompt = body.prompt.trim();
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new HttpError(400, `prompt must not exceed ${MAX_PROMPT_LENGTH} characters.`);
  }
  return { conversationId, prompt };
}
