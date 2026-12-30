import { Router } from "express";

export function createProfileRoutes(controller) {
  const router = Router();
  router.post("/", controller.createProfile);
  router.get("/", controller.listProfiles);
  router.get("/:id/practice-sets", controller.listPracticeSets);
  router.get("/:id/reviews", controller.listReviews);
  return router;
}
