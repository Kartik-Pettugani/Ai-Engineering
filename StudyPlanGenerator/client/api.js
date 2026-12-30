async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  listGoals: () => request("/api/goals"),
  createGoal: (payload) => request("/api/goals", { method: "POST", body: JSON.stringify(payload) }),
  updateGoal: (id, payload) =>
    request(`/api/goals/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteGoal: (id) => request(`/api/goals/${id}`, { method: "DELETE" }),
  listPlans: (goalId) => request(goalId ? `/api/plans?goalId=${goalId}` : "/api/plans"),
  previewPlan: (goalId) =>
    request("/api/plans/preview", { method: "POST", body: JSON.stringify({ goalId }) }),
  confirmPlan: (payload) =>
    request("/api/plans/confirm", { method: "POST", body: JSON.stringify(payload) }),
};
