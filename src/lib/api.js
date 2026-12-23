async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const error = new Error(payload.message || payload.error || "Request failed");
    error.status = response.status;
    if (payload.details) {
      error.details = payload.details;
    }
    throw error;
  }

  return response.json();
}

export const api = {
  getHealth: () => request("/health"),
  getWeeks: () => request("/weeks"),
  ensureNextWeek: () => request("/weeks/ensure-next", { method: "POST" }),
  getBoard: (weekId) => request(`/board/${weekId}`),
  getBoardStatus: (weekId) => request(`/board/${weekId}/status`),
  getStats: (params = {}) => request(`/stats?${new URLSearchParams(params).toString()}`),
  getAreas: () => request("/areas"),
  getIssues: (params) => request(`/issues?${new URLSearchParams(params).toString()}`),
  getActiveIssues: (weekId) =>
    request(`/issues?${new URLSearchParams({ active_only: "1", ...(weekId ? { week_id: weekId } : {}) }).toString()}`),
  createIssue: (payload) => request("/issues", { method: "POST", body: JSON.stringify(payload) }),
  updateIssue: (id, payload) =>
    request(`/issues/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteIssue: (id) => request(`/issues/${id}`, { method: "DELETE" }),
  setOverride: (cellId, manual_override_status) =>
    request(`/board/cells/${cellId}/override`, {
      method: "PATCH",
      body: JSON.stringify({ manual_override_status })
    }),
  getTopics: (status) => request(`/topics${status ? `?status=${status}` : ""}`),
  createTopic: (payload) => request("/topics", { method: "POST", body: JSON.stringify(payload) }),
  updateTopic: (id, payload) => request(`/topics/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTopic: (id) => request(`/topics/${id}`, { method: "DELETE" }),
  resetDemo: () => request("/demo/reset", { method: "POST" })
};
