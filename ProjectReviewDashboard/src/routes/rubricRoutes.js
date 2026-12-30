import { Router } from "express";

export function createRubricRoutes(controller) {
  const router = Router();
  router.get("/", controller.listRubrics);
  router.post("/", controller.createRubric);
  return router;
}
