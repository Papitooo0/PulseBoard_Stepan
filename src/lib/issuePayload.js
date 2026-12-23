import { toLocalDateInput } from "./date";

// Builds the PUT /api/issues/:id body from an issue as returned by the API,
// optionally overriding some fields (e.g. toggling one workflow step).
export function issueToPayload(issue, patch = {}) {
  const merged = { ...issue, ...patch };
  return {
    week_id: merged.week_id,
    area_id: merged.area_id,
    day_of_week: merged.day_of_week,
    reported_at: toLocalDateInput(merged.reported_at),
    reported_by: merged.reported_by || "",
    short_title: merged.short_title || "",
    is_in_progress: Boolean(merged.is_in_progress),
    is_done: Boolean(merged.is_done),
    is_verified: Boolean(merged.is_verified),
    is_effective: Boolean(merged.is_effective),
    problem_description: merged.problem_description || "",
    action_required: merged.action_required || "",
    owner: merged.owner || "",
    due_date: toLocalDateInput(merged.due_date),
    priority: merged.priority || "medium",
    notes: merged.notes || ""
  };
}

export const DELETE_CONFIRM =
  "Usunąć ten problem? Zniknie z tablicy, list i archiwum we wszystkich tygodniach.";
