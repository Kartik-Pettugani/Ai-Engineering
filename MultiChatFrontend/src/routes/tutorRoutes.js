import { Router } from "express";

export function createTutorRoutes(controller) {
  const router = Router();
  router.post("/chat", controller.chat);
  router.delete("/conversations/:id", controller.deleteConversation);
  return router;
}
