import { randomUUID } from "node:crypto";
import { generateStudyPlan } from "../services/plannerService.js";
import { calculateStudyWindow } from "../utils/dates.js";
import { HttpError } from "../utils/errors.js";
import {
  validateConfirmRequest,
  validateObjectId,
  validatePreviewRequest,
} from "../utils/validation.js";

function toIsoString(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function serializePlan(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    goalId: String(plain.goalId),
    goalVersion: plain.goalVersion,
    days: plain.days,
    availableHours: plain.availableHours,
    generatedPlan: plain.generatedPlan,
    source: plain.source,
    ...(plain.previewId ? { previewId: plain.previewId } : {}),
    createdAt: toIsoString(plain.createdAt),
    updatedAt: toIsoString(plain.updatedAt),
  };
}

export function createPlanController({
  StudyGoal,
  StudyPlan,
  llm,
  planner = generateStudyPlan,
  now = () => new Date(),
  createPreviewId = randomUUID,
}) {
  return {
    async listPlans(req, res) {
      const filter = {};
      if (req.query.goalId !== undefined) {
        filter.goalId = validateObjectId(String(req.query.goalId), "goalId");
      }
      const plans = await StudyPlan.find(filter).sort({ createdAt: -1 });
      res.status(200).json(plans.map(serializePlan));
    },

    async previewPlan(req, res) {
      const { goalId } = validatePreviewRequest(req.body);
      const goal = await StudyGoal.findById(goalId);
      if (!goal) {
        throw new HttpError(404, "Study goal not found.");
      }

      const window = calculateStudyWindow(goal.deadline, goal.hoursPerDay, now());
      const generatedPlan = await planner(llm, { goal, window });
      const goalVersion = toIsoString(goal.updatedAt);

      res.status(200).json({
        goalId: String(goal._id),
        days: window.days,
        availableHours: window.availableHours,
        goalVersion,
        previewId: createPreviewId(),
        generatedPlan,
      });
    },

    async confirmPlan(req, res) {
      const { goalId, goalVersion, generatedPlan, previewId } = validateConfirmRequest(req.body);
      const goal = await StudyGoal.findById(goalId);
      if (!goal) {
        throw new HttpError(404, "Study goal not found.");
      }

      const window = calculateStudyWindow(goal.deadline, goal.hoursPerDay, now());
      const currentVersion = toIsoString(goal.updatedAt);
      if (currentVersion !== goalVersion) {
        throw new HttpError(
          409,
          "Goal was updated after this preview was generated. Please request a fresh preview."
        );
      }

      if (previewId) {
        const duplicate = await StudyPlan.findOne({ previewId });
        if (duplicate) {
          throw new HttpError(409, "This preview has already been confirmed and saved.");
        }
      }

      const saved = await StudyPlan.create({
        goalId: goal._id,
        goalVersion: currentVersion,
        days: window.days,
        availableHours: window.availableHours,
        generatedPlan,
        source: "ai",
        ...(previewId ? { previewId } : {}),
      });

      res.status(201).json(serializePlan(saved));
    },
  };
}
