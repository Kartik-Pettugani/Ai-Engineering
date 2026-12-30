import { EXPERIENCE_LEVELS } from "../models/InterviewProfile.js";
import { RUBRIC_TYPES } from "../models/PracticeSet.js";
import { HttpError, isValidObjectId } from "./errors.js";

function requireNonEmptyString(value, fieldName, maxLength = 5000) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${fieldName} must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

export function validateObjectId(value, fieldName = "profileId") {
  if (!isValidObjectId(value)) {
    throw new HttpError(400, `${fieldName} must be a valid 24-character MongoDB ObjectId.`);
  }
  return value;
}

function validateRubricType(value) {
  if (value === undefined || value === null || value === "") {
    return "conceptual";
  }
  if (!RUBRIC_TYPES.includes(value)) {
    throw new HttpError(400, `rubricType must be one of: ${RUBRIC_TYPES.join(", ")}.`);
  }
  return value;
}

export function validateCreateProfile(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const role = requireNonEmptyString(body.role, "role", 120);
  if (!EXPERIENCE_LEVELS.includes(body.experienceLevel)) {
    throw new HttpError(400, `experienceLevel must be one of: ${EXPERIENCE_LEVELS.join(", ")}.`);
  }
  if (!Array.isArray(body.topics) || body.topics.length === 0) {
    throw new HttpError(400, "topics must be a non-empty array of strings.");
  }
  const topics = [
    ...new Set(
      body.topics.map((item) => {
        if (typeof item !== "string" || !item.trim()) {
          throw new HttpError(400, "Each topic must be a non-empty string.");
        }
        return item.trim();
      })
    ),
  ];
  return { role, experienceLevel: body.experienceLevel, topics };
}

export function validateGeneratePractice(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const profileId = validateObjectId(body.profileId, "profileId");
  const count = body.questionCount;
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    throw new HttpError(400, "questionCount must be an integer between 1 and 10.");
  }
  const rubricType = validateRubricType(body.rubricType);
  return { profileId, questionCount: count, rubricType };
}

export function validateReviewAnswer(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const profileId = validateObjectId(body.profileId, "profileId");
  const question = requireNonEmptyString(body.question, "question", 5000);
  const answer = requireNonEmptyString(body.answer, "answer", 20000);
  const rubricType = validateRubricType(body.rubricType);
  return { profileId, question, answer, rubricType };
}
