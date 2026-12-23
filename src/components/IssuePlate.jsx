import clsx from "clsx";
import { ISSUE_STATUS_LABELS, STATE_TILE } from "../lib/constants";
import { formatDayMonth, toLocalDateInput, todayLocal } from "../lib/date";

// One problem as a plate filled with the colour of its state: title on top,
// responsible person and due date below. Overdue problems get a pink foot.
export function IssuePlate({ issue, onOpen, large = false, first = false }) {
  return (
    <button
      type="button"
      data-testid="issue-chip"
      data-issue-id={issue.id}
      data-state={issue.workflow_state}
      data-overdue={issue.is_overdue ? "1" : "0"}
      title={issue.short_title}
      aria-label={`Edytuj: ${issue.short_title}, ${ISSUE_STATUS_LABELS[issue.workflow_state].toLowerCase()}, ${issue.owner || "brak osoby"}, ${dueText(issue)}`}
      onClick={() => onOpen(issue)}
      className={clsx(
        "plate",
        large && "plate-lg w-full rounded-[2px]",
        first && "plate-first",
        issue.is_overdue && "plate-late",
        STATE_TILE[issue.workflow_state]
      )}
    >
      <span className={clsx("plate-title", issue.is_closed && "!font-medium")}>{keepCodesTogether(issue.short_title)}</span>
      <span className="plate-foot">
        <span className="min-w-0 truncate">{issue.owner || "brak osoby"}</span>
        <span className={issue.is_closed ? "font-semibold text-state-ok-ink" : undefined}>{dueText(issue)}</span>
      </span>
    </button>
  );
}

function dueText(issue) {
  if (issue.is_closed) {
    return "zamknięty";
  }
  const due = toLocalDateInput(issue.due_date);
  if (!due) {
    return "bez terminu";
  }
  if (issue.is_overdue) {
    return `termin ${formatDayMonth(due)}`;
  }
  return due === todayLocal() ? "na dziś" : `do ${formatDayMonth(due)}`;
}

// Equipment codes ("M-14", "P-7") are not broken at the hyphen.
function keepCodesTogether(title) {
  return title.split(/((?<![\p{L}\d])\p{L}{1,3}-\d{1,4}(?![\p{L}\d]))/u).map((part, index) =>
    index % 2 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    )
  );
}
