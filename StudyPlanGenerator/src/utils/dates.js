import { HttpError } from "./errors.js";

export const MS_PER_DAY = 86_400_000;
export const MAX_PLAN_DAYS = 30;

export function getUtcDateStart(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new HttpError(400, "Invalid date value.");
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function parseUtcDate(value, fieldName = "deadline") {
  if (value instanceof Date) {
    return getUtcDateStart(value);
  }
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${fieldName} must be a valid UTC date string (YYYY-MM-DD or ISO-8601).`);
  }
  const trimmed = value.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const candidate = new Date(Date.UTC(year, month - 1, day));
    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      throw new HttpError(400, `${fieldName} is not a valid calendar date.`);
    }
    return candidate;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `${fieldName} must be a valid date.`);
  }
  return getUtcDateStart(parsed);
}

export function formatUtcDate(date) {
  return getUtcDateStart(date).toISOString().slice(0, 10);
}

export function addUtcDays(date, days) {
  const start = getUtcDateStart(date);
  return new Date(start.getTime() + days * MS_PER_DAY);
}

export function calculateStudyWindow(deadline, hoursPerDay, referenceDate = new Date()) {
  const todayUtc = getUtcDateStart(referenceDate);
  const deadlineUtc = parseUtcDate(deadline, "deadline");
  const diffDays = Math.floor((deadlineUtc.getTime() - todayUtc.getTime()) / MS_PER_DAY);
  const days = diffDays + 1;

  if (days < 1) {
    throw new HttpError(400, "Deadline cannot be in the past.");
  }
  if (days > MAX_PLAN_DAYS) {
    throw new HttpError(400, `Study plan duration cannot exceed ${MAX_PLAN_DAYS} days.`);
  }
  if (typeof hoursPerDay !== "number" || !Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) {
    throw new HttpError(400, "hoursPerDay must be a positive number up to 24.");
  }

  const availableHours = Math.round(days * hoursPerDay * 100) / 100;
  return {
    days,
    availableHours,
    startDate: formatUtcDate(todayUtc),
    deadlineDate: formatUtcDate(deadlineUtc),
  };
}
