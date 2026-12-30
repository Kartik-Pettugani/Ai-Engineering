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
  listRubrics: () => request("/api/rubrics"),
  createRubric: (payload) =>
    request("/api/rubrics", { method: "POST", body: JSON.stringify(payload) }),
  listSubmissions: () => request("/api/submissions"),
  createSubmission: (payload) =>
    request("/api/submissions", { method: "POST", body: JSON.stringify(payload) }),
  listReviews: (submissionId) => request(`/api/submissions/${submissionId}/reviews`),
  generateDraft: (submissionId) =>
    request(`/api/submissions/${submissionId}/reviews`, { method: "POST" }),
  approveReview: (reviewId, finalFeedback) =>
    request(`/api/reviews/${reviewId}/approve`, {
      method: "PATCH",
      body: JSON.stringify({ finalFeedback }),
    }),
};
