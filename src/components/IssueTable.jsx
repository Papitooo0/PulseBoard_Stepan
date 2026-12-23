import { useMemo, useState } from "react";
import clsx from "clsx";
import { DAYS, ISSUE_STATUS_LABELS, STATE_TILE, dayLabel, sectionLabel } from "../lib/constants";
import { formatDatePL, formatWeekLabel } from "../lib/date";
import { plural } from "../lib/plural";
import { useIssueEditor } from "../hooks/useIssueEditor";
import { IssuePlate } from "./IssuePlate";
import { PencilIcon, SortIcon, TrashIcon } from "./Icons";

const COLUMNS = [
  { key: "week_start_date", label: "Tydzień" },
  { key: "day_of_week", label: "Dzień" },
  { key: "area_name", label: "Obszar" },
  { key: "short_title", label: "Problem" },
  { key: "reported_by", label: "Zgłasza" },
  { key: "owner", label: "Odpowiedzialny" },
  { key: "due_date", label: "Termin" },
  { key: "workflow_state", label: "Status" }
];

const STATE_ORDER = { new: 0, in_progress: 1, closed: 2 };

function weekText(issue) {
  return issue.iso_week ? `${issue.iso_week}/${issue.year}` : "-";
}

export function IssueTable({ issues, areas, sections, weeks = [], filters, onFiltersChange, onIssuesChanged }) {
  const [sortKey, setSortKey] = useState("week_start_date");
  const [sortDir, setSortDir] = useState("desc");
  // An edited problem keeps its own week.
  const editor = useIssueEditor({ areas, weekId: null, onSaved: onIssuesChanged });

  const sortedIssues = useMemo(() => {
    const items = [...issues];
    items.sort((a, b) => compareValues(a, b, sortKey, sortDir));
    return items;
  }, [issues, sortDir, sortKey]);

  function changeSort(key) {
    if (sortKey === key) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  }

  const filterProps = (name) => ({
    value: filters[name],
    onChange: (event) => onFiltersChange({ [name]: event.target.value })
  });

  return (
    <section>
      <div className="page-bar">
        <h1 className="page-title">Archiwum</h1>
        <p className="page-note tabular sm:pt-1.5">{plural(sortedIssues.length, "problem", "problemy", "problemów")}</p>
        {!filters.week_id ? (
          <p className="text-[15px] leading-tight text-soft lg:ml-auto">Problem przenoszony między tygodniami jest na liście raz, w najnowszym tygodniu.</p>
        ) : null}
      </div>

      <div data-testid="archive-filters" className="mb-3 grid grid-cols-2 gap-2 max-sm:[&>*]:font-tight max-sm:[&>*]:pl-2.5 lg:grid-cols-4 min-[1501px]:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <select aria-label="Tydzień" data-testid="filter-week" className="field field-quiet" {...filterProps("week_id")}>
          <option value="">Wszystkie tygodnie</option>
          {weeks.map((week) => (
            <option key={week.id} value={week.id}>
              {formatWeekLabel(week)}
            </option>
          ))}
        </select>
        <input aria-label="Szukaj" className="field field-quiet" placeholder="Szukaj w treści" {...filterProps("search")} />
        <select aria-label="Sekcja" className="field field-quiet" {...filterProps("section")}>
          <option value="">Wszystkie sekcje</option>
          {sections.map((section) => (
            <option key={section} value={section}>
              {sectionLabel(section)}
            </option>
          ))}
        </select>
        <select aria-label="Obszar" className="field field-quiet" {...filterProps("area_id")}>
          <option value="">Wszystkie obszary</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </select>
        <select aria-label="Dzień" className="field field-quiet" {...filterProps("day_of_week")}>
          <option value="">Wszystkie dni</option>
          {DAYS.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
        <select aria-label="Status" className="field field-quiet" {...filterProps("status")}>
          <option value="">Każdy status</option>
          {Object.entries(ISSUE_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select aria-label="Termin" className="field field-quiet" {...filterProps("due_state")}>
          <option value="">Każdy termin</option>
          <option value="overdue">Po terminie</option>
          <option value="ontime">W terminie</option>
        </select>
      </div>

      {editor.error ? <p className="message-error mb-3">{editor.error}</p> : null}

      {sortedIssues.length === 0 ? (
        <p className="message-empty">Żaden problem nie pasuje do filtrów.</p>
      ) : (
        <>
          {/* Phones and tablets: plates */}
          <div className="grid gap-x-3 gap-y-2.5 sm:grid-cols-2 min-[1100px]:hidden">
            {sortedIssues.map((issue) => (
              <div key={issue.id} className="flex min-w-0 flex-col gap-[2px]">
                <IssuePlate issue={issue} large onOpen={editor.openIssue} />
                <div className="flex items-center justify-between gap-2 rounded-[2px] bg-tile py-1 pl-3.5 pr-1">
                  <p className="tabular min-w-0 text-[15px] leading-snug text-soft">
                    {`${issue.area_name}, ${dayLabel(issue.day_of_week).toLowerCase()}, tydzień ${weekText(issue)}`}
                  </p>
                  <RowActions issue={issue} editor={editor} />
                </div>
              </div>
            ))}
          </div>

          <div className="relative -mx-[2px] hidden overflow-x-auto min-[1100px]:block">
            <table data-testid="archive-table" className="tiles-table tabular">
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column.key} aria-sort={sortKey === column.key ? (sortDir === "asc" ? "ascending" : "descending") : undefined}>
                      <button
                        type="button"
                        onClick={() => changeSort(column.key)}
                        className="inline-flex items-center gap-1.5 rounded-[2px] hover:underline hover:underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {column.label}
                        {sortKey === column.key ? <SortIcon dir={sortDir} className="h-3.5 w-3.5" /> : null}
                      </button>
                    </th>
                  ))}
                  <th>
                    <span className="sr-only">Edycja</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedIssues.map((issue) => (
                  <tr key={issue.id} data-issue-id={issue.id}>
                    <td className="whitespace-nowrap" data-col="week">
                      {weekText(issue)}
                      {issue.origin_iso_week ? (
                        <span className="block text-sm text-soft">
                          od {issue.origin_iso_week}/{issue.origin_year}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap">{dayLabel(issue.day_of_week)}</td>
                    <td className="max-w-[240px]">{issue.area_name}</td>
                    <td className="min-w-[220px] text-base font-semibold" data-col="title">
                      {issue.short_title}
                    </td>
                    <td>{issue.reported_by || "-"}</td>
                    <td className="whitespace-nowrap">{issue.owner || "-"}</td>
                    <td className={clsx("whitespace-nowrap", issue.is_overdue && "!bg-state-late font-semibold text-state-late-ink")}>
                      {issue.due_date ? formatDatePL(issue.due_date) : "-"}
                      {issue.is_overdue ? <span className="block text-sm">po terminie</span> : null}
                    </td>
                    <td className={clsx("whitespace-nowrap font-medium", STATE_TILE[issue.workflow_state])}>
                      {ISSUE_STATUS_LABELS[issue.workflow_state]}
                    </td>
                    <td className="w-px !px-1 !py-1">
                      <RowActions issue={issue} editor={editor} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {editor.modal}
    </section>
  );
}

function RowActions({ issue, editor }) {
  return (
    <div className="flex shrink-0">
      <button type="button" className="icon-btn" title="Edytuj" aria-label={`Edytuj: ${issue.short_title}`} onClick={() => editor.openIssue(issue)}>
        <PencilIcon className="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        className="icon-btn hover:!text-state-new"
        title="Usuń"
        aria-label={`Usuń: ${issue.short_title}`}
        onClick={() => editor.removeIssue(issue)}
      >
        <TrashIcon className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

function compareValues(a, b, key, direction) {
  const multiplier = direction === "asc" ? 1 : -1;
  if (key === "workflow_state") {
    return (STATE_ORDER[a.workflow_state] - STATE_ORDER[b.workflow_state]) * multiplier;
  }
  if (key === "day_of_week") {
    return (Number(a.day_of_week) - Number(b.day_of_week)) * multiplier;
  }
  const primary = String(a[key] || "").localeCompare(String(b[key] || ""), "pl") * multiplier;
  if (primary !== 0 || key !== "week_start_date") {
    return primary;
  }
  return (Number(a.day_of_week) - Number(b.day_of_week)) * multiplier;
}
