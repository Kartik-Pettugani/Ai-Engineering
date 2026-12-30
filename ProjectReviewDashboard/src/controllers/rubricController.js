import { validateCreateRubric } from "../utils/validation.js";

function toIso(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function serializeRubric(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    title: plain.title,
    criteria: plain.criteria.map((c) => ({ name: c.name, description: c.description })),
    assignmentInstructions: plain.assignmentInstructions,
    createdAt: toIso(plain.createdAt),
    updatedAt: toIso(plain.updatedAt),
  };
}

export function createRubricController({ Rubric }) {
  return {
    async listRubrics(_req, res) {
      const rubrics = await Rubric.find().sort({ createdAt: -1 });
      res.status(200).json(rubrics.map(serializeRubric));
    },

    async createRubric(req, res) {
      const payload = validateCreateRubric(req.body);
      const created = await Rubric.create(payload);
      res.status(201).json(serializeRubric(created));
    },
  };
}
