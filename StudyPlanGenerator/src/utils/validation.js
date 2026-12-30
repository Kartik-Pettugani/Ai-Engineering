import { PROFICIENCY_LEVELS } from "../models/StudyGoal.js";
import { MAX_PLAN_LENGTH } from "../models/StudyPlan.js";
import { calculateStudyWindow, parseUtcDate } from "./dates.js";
import { HttpError, isValidObjectId } from "./errors.js";

function requireNonEmptyString(value, fieldName, maxLength = 500) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${fieldName} must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldName} must not exceed ${maxLength} characters.`);
  }
  return trimmed;
}

function validateTopics(topics) {
  if (!Array.isArray(topics) || topics.length === 0) {
    throw new HttpError(400, "topics must be a non-empty array of strings.");
  }
  const cleaned = topics.map((topic) => {
    if (typeof topic !== "string" || !topic.trim()) {
      throw new HttpError(400, "Each topic must be a non-empty string.");
    }
    return topic.trim();
  });
  return [...new Set(cleaned)];
}

function validateHoursPerDay(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0.25 || value > 24) {
    throw new HttpError(400, "hoursPerDay must be a number between 0.25 and 24.");
  }
  return Math.round(value * 100) / 100;
}

function validateProficiency(value) {
  if (!PROFICIENCY_LEVELS.includes(value)) {
    throw new HttpError(400, `proficiency must be one of: ${PROFICIENCY_LEVELS.join(", ")}.`);
  }
  return value;
}

export function validateObjectId(value, fieldName = "goalId") {
  if (!isValidObjectId(value)) {
    throw new HttpError(400, `${fieldName} must be a valid 24-character MongoDB ObjectId.`);
  }
  return value;
}

export function validateCreateGoal(body, referenceDate = new Date()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const title = requireNonEmptyString(body.title, "title", 200);
  const topics = validateTopics(body.topics);
  const deadline = parseUtcDate(body.deadline, "deadline");
  const hoursPerDay = validateHoursPerDay(body.hoursPerDay);
  const proficiency = validateProficiency(body.proficiency);
  calculateStudyWindow(deadline, hoursPerDay, referenceDate);
  return { title, topics, deadline, hoursPerDay, proficiency };
}

export function validateUpdateGoal(body, existingGoal, referenceDate = new Date()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const update = {};
  if (Object.hasOwn(body, "title")) update.title = requireNonEmptyString(body.title, "title", 200);
  if (Object.hasOwn(body, "topics")) update.topics = validateTopics(body.topics);
  if (Object.hasOwn(body, "deadline")) update.deadline = parseUtcDate(body.deadline, "deadline");
  if (Object.hasOwn(body, "hoursPerDay")) update.hoursPerDay = validateHoursPerDay(body.hoursPerDay);
  if (Object.hasOwn(body, "proficiency")) update.proficiency = validateProficiency(body.proficiency);

  if (Object.keys(update).length === 0) {
    throw new HttpError(400, "Provide at least one field to update.");
  }

  const effectiveDeadline = update.deadline ?? existingGoal.deadline;
  const effectiveHours = update.hoursPerDay ?? existingGoal.hoursPerDay;
  if (Object.hasOwn(update, "deadline") || Object.hasOwn(update, "hoursPerDay")) {
    calculateStudyWindow(effectiveDeadline, effectiveHours, referenceDate);
  }
  return update;
}

export function validatePreviewRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  return {
    goalId: validateObjectId(body.goalId, "goalId"),
  };
}

export function validateConfirmRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  const goalId = validateObjectId(body.goalId, "goalId");
  const goalVersion = requireNonEmptyString(body.goalVersion, "goalVersion", 100);
  if (Number.isNaN(Date.parse(goalVersion))) {
    throw new HttpError(400, "goalVersion must be a valid ISO timestamp string.");
  }
  const generatedPlan = requireNonEmptyString(body.generatedPlan, "generatedPlan", MAX_PLAN_LENGTH);

  const result = { goalId, goalVersion, generatedPlan };
  if (Object.hasOwn(body, "previewId") && body.previewId !== undefined && body.previewId !== null) {
    result.previewId = requireNonEmptyString(body.previewId, "previewId", 128);
  }
  return result;
}
