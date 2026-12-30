import { MAX_FEEDBACK_LENGTH } from "../models/Review.js";
import { HttpError, isValidObjectId } from "./errors.js";

function requireNonEmptyString(value, fieldName, maxLength = 10000) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${fieldName} must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

export function validateObjectId(value, fieldName = "id") {
  if (!isValidObjectId(value)) {
    throw new HttpError(400, `${fieldName} must be a valid 24-character MongoDB ObjectId.`);
  }
  return value;
}

export function validateCreateRubric(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const title = requireNonEmptyString(body.title, "title", 200);
  const assignmentInstructions = requireNonEmptyString(
    body.assignmentInstructions,
    "assignmentInstructions",
    10000
  );

  if (!Array.isArray(body.criteria) || body.criteria.length === 0) {
    throw new HttpError(400, "criteria must be a non-empty array of { name, description } objects.");
  }

  const criteria = body.criteria.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpError(400, `criteria[${idx}] must be an object with name and description.`);
    }
    return {
      name: requireNonEmptyString(item.name, `criteria[${idx}].name`, 120),
      description: requireNonEmptyString(item.description, `criteria[${idx}].description`, 1000),
    };
  });

  return { title, criteria, assignmentInstructions };
}

export function validateCreateSubmission(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const rubricId = validateObjectId(body.rubricId, "rubricId");
  const projectName = requireNonEmptyString(body.projectName, "projectName", 200);
  const summary = requireNonEmptyString(body.summary, "summary", 20000);

  let codeExcerpt = "";
  if (body.codeExcerpt !== undefined && body.codeExcerpt !== null) {
    if (typeof body.codeExcerpt !== "string") {
      throw new HttpError(400, "codeExcerpt must be a string.");
    }
    if (body.codeExcerpt.length > 30000) {
      throw new HttpError(400, "codeExcerpt must not exceed 30000 characters.");
    }
    codeExcerpt = body.codeExcerpt.trim();
  }

  return { rubricId, projectName, summary, codeExcerpt };
}

export function validateApproveReview(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const finalFeedback = requireNonEmptyString(
    body.finalFeedback,
    "finalFeedback",
    MAX_FEEDBACK_LENGTH
  );
  return { finalFeedback };
}
