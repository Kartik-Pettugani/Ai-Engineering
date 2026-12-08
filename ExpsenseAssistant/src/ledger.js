export const expenses = [
  { id: 1, category: "food", amount: 450 },
  { id: 2, category: "travel", amount: 1200 },
  { id: 3, category: "shopping", amount: 2500 },
  { id: 4, category: "food", amount: 800 },
  { id: 5, category: "entertainment", amount: 1500 },
  { id: 6, category: "travel", amount: 600 },
  { id: 7, category: "food", amount: 950 },
  { id: 8, category: "shopping", amount: 3000 },
  { id: 9, category: "utilities", amount: 1800 },
  { id: 10, category: "entertainment", amount: 700 },
];
export const monthlyBudget = 20000;
export const normalize = category => category.trim().toLowerCase();
const paise = amount => Math.round(amount * 100);

export function createLedger(records = expenses, budget = monthlyBudget) {
  const entries = records.map(record => ({ ...record, category: normalize(record.category) }));
  const receipts = new Map();
  const totalPaise = () => entries.reduce((sum, entry) => sum + paise(entry.amount), 0);
  function breakdown() {
    const sums = new Map();
    for (const { category, amount } of entries) sums.set(category, (sums.get(category) ?? 0) + paise(amount));
    const highest = Math.max(...sums.values());
    return {
      amounts: Object.fromEntries([...sums].map(([name, sum]) => [name, sum / 100])),
      highestCategories: [...sums.keys()].filter(name => sums.get(name) === highest),
    };
  }
  return {
    total: () => ({ total: totalPaise() / 100 }),
    category(category) {
      const name = normalize(category);
      const matches = entries.filter(entry => entry.category === name);
      return matches.length ? { category: name, found: true, amount: matches.reduce((sum, e) => sum + paise(e.amount), 0) / 100 } : { category: name, found: false };
    },
    breakdown,
    status(proposedAmount) {
      const spent = totalPaise();
      const left = paise(budget) - spent;
      const status = { budget, total: spent / 100, remaining: left / 100 };
      if (proposedAmount !== undefined) {
        const after = left - paise(proposedAmount);
        Object.assign(status, { proposedAmount, remainingAfterPurchase: after / 100, exceedsBudgetBy: Math.max(0, -after) / 100 });
      }
      return status;
    },
    add(category, amount, approval) {
      category = normalize(category);
      if (!approval || category !== approval.category || amount !== approval.amount) return { recorded: false, reason: "Explicit approval for this category and amount is required." };
      const previous = receipts.get(approval.requestId);
      if (previous) return previous.category === category && previous.amount === amount ? previous : { recorded: false, reason: "Request ID already used for a different expense." };
      if (!Number.isFinite(amount) || amount <= 0 || paise(amount) / 100 !== amount || !Number.isSafeInteger(totalPaise() + paise(amount))) return { recorded: false, reason: "Invalid amount." };
      const entry = { id: (entries.at(-1)?.id ?? 0) + 1, category, amount };
      entries.push(entry);
      const receipt = { recorded: true, ...entry };
      receipts.set(approval.requestId, receipt);
      return receipt;
    },
  };
}
