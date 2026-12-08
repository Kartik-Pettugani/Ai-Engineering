import { AsyncLocalStorage } from "node:async_hooks";
import { createAgent, tool } from "langchain";
import { ChatGoogle } from "@langchain/google";
import { z } from "zod";
import { createLedger, normalize } from "./ledger.js";

const approvalContext = new AsyncLocalStorage();
const category = z.string().trim().min(1).transform(normalize);
const amount = z.number().positive().max(1e12).refine(value => Math.round(value * 100) / 100 === value, "Use at most two decimal places.");
export const approvalSchema = z.object({ category, amount, requestId: z.string().trim().min(1) }).strict();
const empty = z.object({}).strict();

export function expenseTools(ledger) {
  function define(name, description, schema, calculate) {
    return tool(input => {
      console.info(JSON.stringify({ tool: name, input }));
      return JSON.stringify(calculate(input));
    }, { name, description, schema });
  }
  return [
    define("get_total_expenses", "Get the total spent this month in INR.", empty, ledger.total),
    define("get_category_expenses", "Look up expenditure for one category or report no recorded category.", z.object({ category }), input => ledger.category(input.category)),
    define("get_expense_breakdown", "Get all category totals and the highest categories for comparisons and budgeting suggestions.", empty, ledger.breakdown),
    define("get_budget_status", "Get budget, total and balance in INR. For a hypothetical purchase, pass its proposedAmount to calculate the shortfall or remaining balance.", z.object({ proposedAmount: amount.optional() }), input => ledger.status(input.proposedAmount)),
    define("add_expense", "Record one explicitly approved expense. A hypothetical purchase is a budget-status query. Inspect the recorded flag before confirming.", z.object({ category, amount }), input => ledger.add(input.category, input.amount, approvalContext.getStore())),
  ];
}

export function createExpenseAgent(apiKey, model) {
  if (!apiKey || !model) throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL in .env.");
  return createAgent({
    model: new ChatGoogle({ apiKey, model, temperature: 0.1, maxRetries: 1 }),
    tools: expenseTools(createLedger()),
    systemPrompt: "Answer questions about this single simulated month in INR. Always call the appropriate tools for the current request. Use only their values for amounts, rankings and balances. Never calculate an exact number yourself. For proposed spending, supply proposedAmount to get_budget_status. For a combined question retrieve each relevant result. For advice retrieve the breakdown and give practical discretionary suggestions based on recorded spending. Treat an unknown category as unrecorded. Only request add_expense when the user asks to record a real expense. Confirm a write only when the tool reports recorded:true. Tell the user changes reset on restart. Give a concise natural-language reply.",
  });
}

export async function chat(agent, prompt, approval) {
  const { messages } = await approvalContext.run(approval, () => agent.invoke({
    messages: [{ role: "user", content: prompt }],
  }, { recursionLimit: 12, signal: AbortSignal.timeout(60000) }));
  const outputs = messages.filter(m => m.type === "tool" && m.status !== "error");
  const final = messages.at(-1);
  if (!outputs.length || final?.type !== "ai" || final.tool_calls?.length || !final.text?.trim()) throw new Error("Missing tool-grounded reply.");
  const write = outputs.find(m => m.name === "add_expense");
  if (write && !JSON.parse(write.text).recorded) return JSON.parse(write.text).reason;
  return final.text.trim();
}
