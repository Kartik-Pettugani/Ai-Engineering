import {
  buildEvaluatorPayload,
  buildEvaluatorSystemPrompt,
} from "../prompts/evaluatorPrompt.js";
import { invokePlainText } from "./llmService.js";

export async function evaluateCandidateAnswer(llm, { profile, question, answer, rubricType }) {
  return invokePlainText(llm, {
    systemPrompt: buildEvaluatorSystemPrompt(rubricType),
    userPayload: buildEvaluatorPayload({ profile, question, answer, rubricType }),
  });
}
