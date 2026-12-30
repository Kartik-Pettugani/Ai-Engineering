import { Router } from "express";

export function createGoalRoutes(goalController) {
  const router = Router();
  router.get("/", goalController.listGoals);
  router.post("/", goalController.createGoal);
  router.patch("/:id", goalController.updateGoal);
  router.delete("/:id", goalController.deleteGoal);
  return router;
}
