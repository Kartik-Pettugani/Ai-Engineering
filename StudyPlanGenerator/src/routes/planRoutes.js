import { Router } from "express";

export function createPlanRoutes(planController) {
  const router = Router();
  router.get("/", planController.listPlans);
  router.post("/preview", planController.previewPlan);
  router.post("/confirm", planController.confirmPlan);
  return router;
}
