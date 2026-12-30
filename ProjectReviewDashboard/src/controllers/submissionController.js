import { generateDraftReview } from "../services/reviewService.js";
import { HttpError } from "../utils/errors.js";
import {
  validateApproveReview,
  validateCreateSubmission,
  validateObjectId,
} from "../utils/validation.js";

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function serializeSubmission(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    rubricId: String(plain.rubricId),
    projectName: plain.projectName,
    summary: plain.summary,
    codeExcerpt: plain.codeExcerpt ?? "",
    status: plain.status,
    createdAt: toIso(plain.createdAt),
    updatedAt: toIso(plain.updatedAt),
  };
}

function serializeReview(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    submissionId: String(plain.submissionId),
    draftFeedback: plain.draftFeedback,
    finalFeedback: plain.finalFeedback ?? null,
    status: plain.status,
    approvedAt: toIso(plain.approvedAt),
    createdAt: toIso(plain.createdAt),
    updatedAt: toIso(plain.updatedAt),
  };
}

export function createSubmissionController({
  Rubric,
  Submission,
  Review,
  llm,
  reviewer = generateDraftReview,
}) {
  return {
    async listSubmissions(_req, res) {
      const submissions = await Submission.find().sort({ createdAt: -1 });
      res.status(200).json(submissions.map(serializeSubmission));
    },

    async createSubmission(req, res) {
      const payload = validateCreateSubmission(req.body);
      const rubric = await Rubric.findById(payload.rubricId);
      if (!rubric) {
        throw new HttpError(404, "Rubric not found.");
      }
      const created = await Submission.create({ ...payload, status: "pending" });
      res.status(201).json(serializeSubmission(created));
    },

    async listSubmissionReviews(req, res) {
      const submissionId = validateObjectId(req.params.id, "submissionId");
      const submission = await Submission.findById(submissionId);
      if (!submission) {
        throw new HttpError(404, "Submission not found.");
      }
      const reviews = await Review.find({ submissionId }).sort({ createdAt: -1 });
      res.status(200).json(reviews.map(serializeReview));
    },

    async generateDraft(req, res) {
      const submissionId = validateObjectId(req.params.id, "submissionId");
      const submission = await Submission.findById(submissionId);
      if (!submission) {
        throw new HttpError(404, "Submission not found.");
      }
      const rubric = await Rubric.findById(submission.rubricId);
      if (!rubric) {
        throw new HttpError(404, "Associated rubric not found.");
      }

      const draftFeedback = await reviewer(llm, { rubric, submission });
      const created = await Review.create({
        submissionId: submission._id,
        draftFeedback,
        finalFeedback: null,
        status: "draft",
        approvedAt: null,
      });

      res.status(201).json(serializeReview(created));
    },

    async approveReview(req, res) {
      const reviewId = validateObjectId(req.params.id, "reviewId");
      const { finalFeedback } = validateApproveReview(req.body);

      const existing = await Review.findById(reviewId);
      if (!existing) {
        throw new HttpError(404, "Review not found.");
      }
      if (existing.status === "approved") {
        throw new HttpError(409, "This review has already been approved and cannot be approved again.");
      }

      const updated = await Review.findOneAndUpdate(
        { _id: reviewId, status: "draft" },
        {
          finalFeedback,
          status: "approved",
          approvedAt: new Date(),
        },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new HttpError(409, "This review has already been approved and cannot be approved again.");
      }

      await Submission.findByIdAndUpdate(updated.submissionId, { status: "reviewed" }, { new: true });

      res.status(200).json(serializeReview(updated));
    },
  };
}
