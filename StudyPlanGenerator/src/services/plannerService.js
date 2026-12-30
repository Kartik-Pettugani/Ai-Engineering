import { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { buildStudyPlannerPayload, STUDY_PLANNER_SYSTEM_PROMPT } from "../prompts/plannerPrompt.js";
import { ProviderError } from "../utils/errors.js";

function extractText(message) {
  if (!message) return "";
  if (typeof message.text === "string") return message.text.trim();
  if (typeof message.content === "string") return message.content.trim();
  return "";
}

export async function generateStudyPlan(llm, { goal, window }) {
  if (!llm || typeof llm.invoke !== "function") {
    throw new ProviderError("AI model client is not configured.");
  }

  let message;
  try {
    message = await llm.invoke(
      [
        ["system", STUDY_PLANNER_SYSTEM_PROMPT],
        ["human", buildStudyPlannerPayload({ goal, window })],
      ],
      { signal: AbortSignal.timeout(60_000) }
    );
  } catch {
    throw new ProviderError();
  }

  const text = extractText(message);
  if (!text) {
    throw new ProviderError("AI model returned an empty study plan. Please try again.");
  }
  if (text.length > MAX_PLAN_LENGTH) {
    throw new ProviderError("AI model returned a plan exceeding the maximum allowed length.");
  }
  return text;
}
