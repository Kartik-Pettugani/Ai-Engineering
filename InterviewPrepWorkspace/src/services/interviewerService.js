import {
  buildInterviewerPayload,
  buildInterviewerSystemPrompt,
} from "../prompts/interviewerPrompt.js";
import { invokePlainText } from "./llmService.js";

export async function generatePracticeQuestions(llm, { profile, questionCount, rubricType }) {
  return invokePlainText(llm, {
    systemPrompt: buildInterviewerSystemPrompt(rubricType),
    userPayload: buildInterviewerPayload({ profile, questionCount, rubricType }),
  });
}
