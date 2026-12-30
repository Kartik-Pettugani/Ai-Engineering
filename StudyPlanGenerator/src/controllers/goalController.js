import { formatUtcDate } from "../utils/dates.js";
import { HttpError } from "../utils/errors.js";
import { validateCreateGoal, validateObjectId, validateUpdateGoal } from "../utils/validation.js";

function serializeGoal(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const updatedAt = plain.updatedAt instanceof Date ? plain.updatedAt : new Date(plain.updatedAt);
  const createdAt = plain.createdAt instanceof Date ? plain.createdAt : new Date(plain.createdAt);
  return {
    _id: String(plain._id),
    title: plain.title,
    topics: plain.topics,
    deadline: formatUtcDate(new Date(plain.deadline)),
    hoursPerDay: plain.hoursPerDay,
    proficiency: plain.proficiency,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

export function createGoalController({ StudyGoal, now = () => new Date() }) {
  return {
    async listGoals(_req, res) {
      const goals = await StudyGoal.find().sort({ createdAt: -1 });
      res.status(200).json(goals.map(serializeGoal));
    },

    async createGoal(req, res) {
      const payload = validateCreateGoal(req.body, now());
      const created = await StudyGoal.create(payload);
      res.status(201).json(serializeGoal(created));
    },

    async updateGoal(req, res) {
      const id = validateObjectId(req.params.id, "goalId");
      const existing = await StudyGoal.findById(id);
      if (!existing) {
        throw new HttpError(404, "Study goal not found.");
      }
      const update = validateUpdateGoal(req.body, existing, now());
      const updated = await StudyGoal.findByIdAndUpdate(id, update, {
        new: true,
        runValidators: true,
      });
      res.status(200).json(serializeGoal(updated));
    },

    async deleteGoal(req, res) {
      const id = validateObjectId(req.params.id, "goalId");
      const deleted = await StudyGoal.findByIdAndDelete(id);
      if (!deleted) {
        throw new HttpError(404, "Study goal not found.");
      }
      res.status(200).json({ deleted: true, _id: String(deleted._id) });
    },
  };
}
