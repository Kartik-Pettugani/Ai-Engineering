import {
  buildReviewerSystemPrompt,
  buildSubmissionEvidencePayload,
} from "../prompts/reviewerPrompt.js";
import { invokePlainText } from "./llmService.js";

export async function generateDraftReview(llm, { rubric, submission }) {
  return invokePlainText(llm, {
    systemPrompt: buildReviewerSystemPrompt(rubric),
    userPayload: buildSubmissionEvidencePayload(submission),
  });
}
