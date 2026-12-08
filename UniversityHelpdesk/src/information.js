import { tool } from "langchain";
import { z } from "zod";

export const universityInformation = [
  { topic: "attendance", information: "Students must maintain a minimum attendance of 75%." },
  { topic: "examination", information: "End-term examinations begin on December 15." },
  { topic: "fees", information: "The semester fee payment deadline is December 5." },
  { topic: "library", information: "The library is open from 8 AM to 10 PM." },
  { topic: "assignments", information: "Late submissions carry a penalty of 10% per day." },
  { topic: "scholarship", information: "Students with a CGPA above 9 are eligible to apply for a merit scholarship." },
];

export function lookup(topic) {
  const normalized = topic.trim().toLowerCase();
  const record = universityInformation.find(entry => entry.topic === normalized);
  return record ? { found: true, ...record } : { found: false, topic: normalized };
}

export const informationTool = tool(({ topic }) => {
  const result = lookup(topic);
  console.info(JSON.stringify({ tool: "get_university_information", topic: result.topic, found: result.found }));
  return JSON.stringify(result);
}, {
  name: "get_university_information",
  description: "Look up one university policy by topic. Returns the stored wording or a not-found result.",
  schema: z.object({ topic: z.string().trim().min(1).describe("One topic name, for example library. Use a short descriptive topic for unknown subjects.") }),
});
