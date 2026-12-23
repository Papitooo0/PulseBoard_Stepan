import clsx from "clsx";
import { memo } from "react";
import { MAGNET_CLASS } from "../lib/constants";

const MAX_ISSUES = 3;

// One cell of the TV board: a coloured "magnet" (cell status) plus the issue
// titles as "sticky notes". Overdue notes get the pink highlighter look.
export const BoardCell = memo(function BoardCell({ cell }) {
  const visibleIssues = cell.issues.slice(0, MAX_ISSUES);
  const hiddenCount = cell.issues.length - visibleIssues.length;
  // TV rows share a fixed screen height: one issue may use two lines,
  // several issues get one line each so they (and "+N") still fit.
  const multiple = cell.issues.length > 1;

  return (
    <div
      data-testid={`board-cell-${cell.id}`}
      data-cell-id={cell.id}
      data-day-of-week={cell.day_of_week}
      data-display-status={cell.display_status}
      className="flex h-full min-h-0 w-full items-start gap-[0.5vh] overflow-hidden p-[0.5vh] text-left"
    >
      <span
        aria-hidden="true"
        className={clsx(
          "mt-[0.25vh] h-[1.6vh] w-[1.6vh] shrink-0 rounded-full shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)]",
          MAGNET_CLASS[cell.display_status] || MAGNET_CLASS.empty
        )}
      />
      <div className="min-w-0 flex-1 space-y-[0.4vh]">
        {visibleIssues.map((issue) => (
          <div
            key={issue.id}
            data-testid="issue-chip"
            data-overdue={issue.is_overdue ? "1" : "0"}
            className={clsx(
              "rounded-[2px] border px-[0.5vh] py-[0.15vh] text-[1.65vh] font-bold leading-[1.18]",
              multiple ? "truncate" : "line-clamp-2 break-words",
              issue.is_overdue
                ? "border-tv-overdue-border border-l-[3px] border-l-tv-overdue-accent bg-tv-overdue-bg text-tv-overdue-text"
                : "border-tv-chip-border bg-tv-chip-bg text-tv-chip-text"
            )}
          >
            {issue.short_title}
          </div>
        ))}

        {hiddenCount > 0 ? <p className="text-[1.5vh] font-bold leading-none text-tv-muted-2">+{hiddenCount} więcej</p> : null}
      </div>
    </div>
  );
}, sameContent);

// The board is polled every 5 seconds; a cell is drawn again only when
// something visible changed.
function sameContent(prev, next) {
  const a = prev.cell;
  const b = next.cell;
  if (a.id !== b.id || a.display_status !== b.display_status || a.issues.length !== b.issues.length) {
    return false;
  }
  return a.issues.every(
    (issue, index) =>
      issue.id === b.issues[index].id &&
      issue.short_title === b.issues[index].short_title &&
      Boolean(issue.is_overdue) === Boolean(b.issues[index].is_overdue)
  );
}
