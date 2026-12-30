import { evaluateCandidateAnswer } from "../services/evaluatorService.js";
import { generatePracticeQuestions } from "../services/interviewerService.js";
import { HttpError } from "../utils/errors.js";
import { validateGeneratePractice, validateReviewAnswer } from "../utils/validation.js";

function toIso(value) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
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

export function createPracticeController({
  InterviewProfile,
  PracticeSet,
  AnswerReview,
  llm,
  interviewer = generatePracticeQuestions,
  evaluator = evaluateCandidateAnswer,
}) {
  return {
    async generatePractice(req, res) {
      const { profileId, questionCount, rubricType } = validateGeneratePractice(req.body);
      const profile = await InterviewProfile.findById(profileId);
      if (!profile) {
        throw new HttpError(404, "Interview profile not found.");
      }

      const questionsText = await interviewer(llm, { profile, questionCount, rubricType });
      const saved = await PracticeSet.create({
        profileId: profile._id,
        questionCount,
        rubricType,
        questionsText,
      });

      res.status(201).json(serializePracticeSet(saved));
    },

    async reviewAnswer(req, res) {
      const { profileId, question, answer, rubricType } = validateReviewAnswer(req.body);
      const profile = await InterviewProfile.findById(profileId);
      if (!profile) {
        throw new HttpError(404, "Interview profile not found.");
      }

      const feedback = await evaluator(llm, { profile, question, answer, rubricType });
      const saved = await AnswerReview.create({
        profileId: profile._id,
        question,
        answer,
        rubricType,
        feedback,
      });

      res.status(201).json(serializeReview(saved));
    },
  };
}
