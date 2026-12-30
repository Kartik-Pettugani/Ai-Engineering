import { createMapMemoryService } from "../src/memory/mapMemoryService.js";
import { createSharedArrayMemory } from "../src/memory/sharedArrayMemory.js";
import { createStatelessMemory } from "../src/memory/statelessMemory.js";
import { buildModelMessages } from "../src/services/tutorService.js";

function summarize(messages) {
  return messages.map(([role, text]) => `${role}: ${text}`).join(" | ");
}

console.log("=== Stage 1: Stateless (system + current prompt only) ===");
const stateless = createStatelessMemory();
const s1 = buildModelMessages({ history: stateless.getHistory(), prompt: "My preferred language is JavaScript." });
stateless.appendTurn("My preferred language is JavaScript.", "Got it! We'll use JavaScript.");
const s2 = buildModelMessages({ history: stateless.getHistory(), prompt: "Which language did I prefer?" });
console.log("Turn 1 input:", summarize(s1.slice(1)));
console.log("Turn 2 input:", summarize(s2.slice(1)), "(NO history sent!)\n");

console.log("=== Stage 2: Shared global Array (UNSAFE cross-chat leakage) ===");
const shared = createSharedArrayMemory();
shared.appendTurn("My preferred language is JavaScript.", "Great, JavaScript!");
const sharedTurnB = buildModelMessages({ history: shared.getHistory(), prompt: "Chat B: Which language did I prefer?" });
console.log("Chat B receives:", summarize(sharedTurnB.slice(1)), "(LEAKED Chat A!)\n");

console.log("=== Stage 3: Map keyed by conversationId (Isolated) ===");
const mapMem = createMapMemoryService();
mapMem.appendTurn("chat-A", "My preferred language is JavaScript.", "Great, JavaScript!");
mapMem.appendTurn("chat-B", "My preferred language is Python.", "Great, Python!");
const mapTurnA = buildModelMessages({ history: mapMem.getHistory("chat-A"), prompt: "Which language did I prefer?" });
const mapTurnB = buildModelMessages({ history: mapMem.getHistory("chat-B"), prompt: "Which language did I prefer?" });
console.log("chat-A receives:", summarize(mapTurnA.slice(1)));
console.log("chat-B receives:", summarize(mapTurnB.slice(1)));
mapMem.clear("chat-A");
console.log("After clearing chat-A -> chat-A history length:", mapMem.getHistory("chat-A").length, "| chat-B history length:", mapMem.getHistory("chat-B").length);
