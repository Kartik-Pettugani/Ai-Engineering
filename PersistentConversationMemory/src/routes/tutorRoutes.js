import { Router } from "express";

export function createTutorRoutes(controller) {
  const router = Router();
  router.post("/chat", controller.chat);
  return router;
}

export function createConversationRoutes(controller) {
  const router = Router();
  router.get("/", controller.listConversations);
  router.get("/:id/messages", controller.getConversationMessages);
  return router;
}
