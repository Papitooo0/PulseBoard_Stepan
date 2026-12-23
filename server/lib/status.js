import { formatISO } from "date-fns";

// Compares calendar dates (not instants), both read in the server's local
// timezone, so an issue due "today" is not flagged overdue until the day
// has actually passed. Comparing `new Date(due_date)` (UTC midnight) against
// `new Date()` (local instant) would otherwise flip issues to overdue hours
// early, depending on the server's UTC offset.
export function computeIssueOverdue(issue, now = new Date()) {
  if (!issue.due_date || isIssueClosed(issue)) {
    return false;
  }

  const todayLocal = formatISO(now, { representation: "date" });
  return issue.due_date.slice(0, 10) < todayLocal;
}

export function isIssueClosed(issue) {
  return Boolean(
    issue.is_in_progress &&
      issue.is_done &&
      issue.is_verified &&
      issue.is_effective
  );
}

export function getIssueWorkflowState(issue) {
  if (isIssueClosed(issue)) {
    return "closed";
  }

  if (!issue.is_in_progress && !issue.is_done) {
    return "new";
  }

  return "in_progress";
}

export function computeCellStatus(issues, manualOverrideStatus = null) {
  if (manualOverrideStatus) {
    return manualOverrideStatus;
  }

  const activeIssues = issues.filter((issue) => !issue.archived);
  if (activeIssues.length === 0) {
    return "green";
  }

  if (activeIssues.some((issue) => !issue.is_in_progress && !issue.is_done)) {
    return "red";
  }

  const allGreen = activeIssues.every((issue) => isIssueClosed(issue));

  if (allGreen) {
    return "green";
  }

  return "yellow";
}
