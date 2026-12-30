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
  listProfiles: () => request("/api/profiles"),
  createProfile: (payload) =>
    request("/api/profiles", { method: "POST", body: JSON.stringify(payload) }),
  listPracticeSets: (profileId) => request(`/api/profiles/${profileId}/practice-sets`),
  listReviews: (profileId) => request(`/api/profiles/${profileId}/reviews`),
  generatePractice: (payload) =>
    request("/api/practice/generate", { method: "POST", body: JSON.stringify(payload) }),
  reviewAnswer: (payload) =>
    request("/api/practice/review", { method: "POST", body: JSON.stringify(payload) }),
};
