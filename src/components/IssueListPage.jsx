import { useState } from "react";
import { api } from "../lib/api";
import { ISSUE_STATUS_LABELS, PRIORITY_LABELS, dayLabel, sectionLabel } from "../lib/constants";
import { todayWeekday } from "../lib/date";
import { issueToPayload } from "../lib/issuePayload";
import { useIssueEditor } from "../hooks/useIssueEditor";
import { IssuePlate } from "./IssuePlate";
import { PencilIcon, TrashIcon } from "./Icons";
import { StepPipeline } from "./StepPipeline";

// To-do list of the selected week, grouped by section like the board.
// The steps can be ticked right in the list.
export function IssueListPage({ issues, areas, weekId, toolbar = null, onIssuesChanged }) {
  const [stepError, setStepError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const editor = useIssueEditor({ areas, weekId, onSaved: onIssuesChanged });
  const error = stepError || editor.error;

  // Closed problems are not shown here.
  const openIssues = issues.filter((issue) => issue.workflow_state !== "closed");
  const groups = groupBySection(openIssues, areas);

  async function toggleStep(issue, key) {
    setBusyId(issue.id);
    setStepError("");
    try {
      await api.updateIssue(issue.id, issueToPayload(issue, { [key]: !issue[key] }));
      await onIssuesChanged?.();
    } catch (err) {
      setStepError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-bar">
        <h1 className="page-title">Problemy</h1>
        <p className="page-note tabular sm:pt-1.5">{openIssues.length} do zamknięcia</p>
        <div className="w-full sm:w-auto lg:ml-auto">{toolbar}</div>
        <button
          type="button"
          data-testid="add-issue-problems"
          onClick={() => editor.openIssue({ week_id: weekId, day_of_week: todayWeekday() })}
          className="btn btn-primary w-full sm:w-auto"
        >
          Dodaj problem
        </button>
      </div>

      {error ? <p className="message-error mb-3">{error}</p> : null}

      {groups.length > 0 ? (
        <div className="space-y-3 lg:space-y-[2px]">
          {groups.map((group) => (
            <section key={group.section} className="grid gap-[2px] lg:grid-cols-[124px_minmax(0,1fr)] min-[1501px]:grid-cols-[152px_minmax(0,1fr)]">
              <h2 className="board-section py-2 lg:py-0">{sectionLabel(group.section)}</h2>
              <div className="min-w-0 space-y-2 lg:space-y-[2px]">
                {group.issues.map((issue) => (
                  <ProblemRow
                    key={issue.id}
                    issue={issue}
                    busy={busyId === issue.id}
                    onEdit={() => editor.openIssue(issue)}
                    onDelete={() => editor.removeIssue(issue)}
                    onToggleStep={(key) => toggleStep(issue, key)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="message-empty">W tym tygodniu nie ma otwartych problemów.</p>
      )}

      {editor.modal}
    </>
  );
}

function ProblemRow({ issue, busy, onEdit, onDelete, onToggleStep }) {
  return (
    <article
      data-testid={`problem-card-${issue.id}`}
      className="grid gap-[2px] lg:grid-cols-[150px_minmax(0,5fr)_minmax(0,6fr)] min-[1280px]:grid-cols-[186px_minmax(0,4fr)_minmax(0,5fr)_minmax(420px,4fr)_auto] min-[1501px]:grid-cols-[236px_minmax(0,4fr)_minmax(0,5fr)_minmax(480px,4fr)_auto]"
    >
      <div className="board-area flex-wrap content-center justify-between gap-x-3 py-2 lg:flex-col lg:flex-nowrap lg:items-start lg:justify-center lg:gap-y-1">
        <span>{issue.area_name}</span>
        <span className="text-sm text-soft">{dayLabel(issue.day_of_week)}</span>
      </div>

      <div className="flex min-w-0 min-h-[76px]">
        <IssuePlate issue={issue} large onOpen={onEdit} />
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-1 rounded-[2px] bg-tile px-3.5 py-2.5">
        {issue.action_required || issue.problem_description ? (
          <p className="line-clamp-2 text-base leading-snug text-ink">{issue.action_required || issue.problem_description}</p>
        ) : null}
        <p className="tabular text-sm leading-snug text-soft">{details(issue)}</p>
      </div>

      <div className="lg:col-span-2 min-[1280px]:col-span-1">
        <StepPipeline values={issue} disabled={busy} onToggle={onToggleStep} />
      </div>

      <div className="flex items-center justify-end rounded-[2px] bg-tile px-1">
        <button type="button" onClick={onEdit} aria-label={`Edytuj: ${issue.short_title}`} title="Edytuj" className="icon-btn">
          <PencilIcon className="h-[18px] w-[18px]" />
        </button>
        <button type="button" onClick={onDelete} aria-label={`Usuń: ${issue.short_title}`} title="Usuń" className="icon-btn hover:!text-state-new">
          <TrashIcon className="h-[18px] w-[18px]" />
        </button>
      </div>
    </article>
  );
}

// "W toku, priorytet wysoki. Zgłasza MK. Otwarty od tygodnia 50/2026."
function details(issue) {
  const priority = PRIORITY_LABELS[issue.priority];
  return [
    `${ISSUE_STATUS_LABELS[issue.workflow_state]}${issue.is_overdue ? ", po terminie" : ""}${priority ? `, priorytet ${priority.toLowerCase()}` : ""}.`,
    issue.reported_by ? `Zgłasza ${issue.reported_by}.` : "",
    issue.origin_iso_week ? `Otwarty od tygodnia ${issue.origin_iso_week}/${issue.origin_year}.` : ""
  ]
    .filter(Boolean)
    .join(" ");
}

// Sections and areas in the board order, then by day.
function groupBySection(issues, areas) {
  const areaOrder = new Map(areas.map((area, index) => [area.id, index]));
  const position = (issue) => areaOrder.get(issue.area_id) ?? areas.length;
  const sorted = [...issues].sort((a, b) => position(a) - position(b) || a.day_of_week - b.day_of_week);
  const groups = [];
  for (const issue of sorted) {
    let group = groups.find((item) => item.section === issue.section_name);
    if (!group) {
      group = { section: issue.section_name, issues: [] };
      groups.push(group);
    }
    group.issues.push(issue);
  }
  return groups;
}
