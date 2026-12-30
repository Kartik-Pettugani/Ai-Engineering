import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDatabase } from "./config/db.js";
import { Conversation } from "./models/Conversation.js";
import { Message } from "./models/Message.js";

dotenv.config({ quiet: true });

async function seed() {
  await connectDatabase();

  const samples = [
    {
      _id: "seed-js-closures",
      title: "Explain JavaScript closures with a small counter example",
      turns: [
        {
          role: "user",
          content: "Explain JavaScript closures with a small counter example.",
        },
        {
          role: "assistant",
          content:
            "A closure lets an inner function remember variables from its outer scope even after the outer function returns. Example: function makeCounter() { let n = 0; return () => ++n; }",
        },
      ],
    },
    {
      _id: "seed-react-hooks",
      title: "Why does useEffect need a dependency array?",
      turns: [
        {
          role: "user",
          content: "Why does useEffect need a dependency array?",
        },
        {
          role: "assistant",
          content:
            "The dependency array tells React when to re-run the effect. Pass [] to run once on mount, or list reactive values so stale closures are avoided.",
        },
      ],
    },
  ];

  for (const sample of samples) {
    const existing = await Conversation.findById(sample._id);
    if (existing) {
      console.log(`Skipped existing conversation: ${sample._id}`);
      continue;
    }
    await Conversation.create({ _id: sample._id, title: sample.title });
    for (const msg of sample.turns) {
      await Message.create({ conversationId: sample._id, role: msg.role, content: msg.content });
    }
    console.log(`Seeded conversation: ${sample._id} (${sample.turns.length} messages)`);
  }

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("Seed failed:", error.message);
  process.exit(1);
});
