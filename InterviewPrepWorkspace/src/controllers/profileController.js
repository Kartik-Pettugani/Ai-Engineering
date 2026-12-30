import { HttpError } from "../utils/errors.js";
import { validateCreateProfile, validateObjectId } from "../utils/validation.js";

function toIso(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function serializeProfile(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    role: plain.role,
    experienceLevel: plain.experienceLevel,
    topics: plain.topics,
    createdAt: toIso(plain.createdAt),
    updatedAt: toIso(plain.updatedAt),
  };
}

function serializePracticeSet(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    profileId: String(plain.profileId),
    questionCount: plain.questionCount,
    rubricType: plain.rubricType,
    questionsText: plain.questionsText,
    createdAt: toIso(plain.createdAt),
  };
}

function serializeReview(doc) {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    _id: String(plain._id),
    profileId: String(plain.profileId),
    question: plain.question,
    answer: plain.answer,
    rubricType: plain.rubricType,
    feedback: plain.feedback,
    createdAt: toIso(plain.createdAt),
  };
}

export function createProfileController({ InterviewProfile, PracticeSet, AnswerReview }) {
  return {
    async createProfile(req, res) {
      const payload = validateCreateProfile(req.body);
      const created = await InterviewProfile.create(payload);
      res.status(201).json(serializeProfile(created));
    },

    async listProfiles(_req, res) {
      const profiles = await InterviewProfile.find().sort({ createdAt: -1 });
      res.status(200).json(profiles.map(serializeProfile));
    },

    async listPracticeSets(req, res) {
      const profileId = validateObjectId(req.params.id, "profileId");
      const profile = await InterviewProfile.findById(profileId);
      if (!profile) {
        throw new HttpError(404, "Interview profile not found.");
      }
      const sets = await PracticeSet.find({ profileId }).sort({ createdAt: -1 });
      res.status(200).json(sets.map(serializePracticeSet));
    },

    async listReviews(req, res) {
      const profileId = validateObjectId(req.params.id, "profileId");
      const profile = await InterviewProfile.findById(profileId);
      if (!profile) {
        throw new HttpError(404, "Interview profile not found.");
      }
      const reviews = await AnswerReview.find({ profileId }).sort({ createdAt: -1 });
      res.status(200).json(reviews.map(serializeReview));
    },
  };
}
