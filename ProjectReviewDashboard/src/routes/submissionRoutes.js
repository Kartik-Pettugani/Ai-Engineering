import { Router } from "express";

export function createSubmissionRoutes(controller) {
  const router = Router();
  router.get("/", controller.listSubmissions);
  router.post("/", controller.createSubmission);
  router.get("/:id/reviews", controller.listSubmissionReviews);
  router.post("/:id/reviews", controller.generateDraft);
  return router;
}

export function createReviewRoutes(controller) {
  const router = Router();
  router.patch("/:id/approve", controller.approveReview);
  return router;
}
