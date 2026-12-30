import { Router } from "express";

export function createPracticeRoutes(controller) {
  const router = Router();
  router.post("/generate", controller.generatePractice);
  router.post("/review", controller.reviewAnswer);
  return router;
}
