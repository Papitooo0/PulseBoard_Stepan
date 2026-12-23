import clsx from "clsx";
import { ISSUE_STATUS_DOT, dayLabel } from "../lib/constants";

// List of active problems next to the board in TV mode.
export function TvIssueList({ activeIssues, className }) {
  return (
    <aside
      data-testid="sidepanel"
      className={clsx("min-h-0 flex-col overflow-hidden rounded-[4px] border border-tv-line bg-tv-panel", className)}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-tv-line-strong px-[1.2vh] py-[0.9vh]">
        <h2 className="text-[1.4vh] font-bold uppercase tracking-[0.16em] text-tv-muted-2">Aktywne problemy</h2>
        <span className="tabular text-[2vh] font-bold text-tv-text">{activeIssues.length}</span>
      </div>
      <div data-testid="active-issues" className="min-h-0 flex-1 overflow-hidden">
        {activeIssues.length > 0 ? (
          activeIssues.map((issue) => (
            <article
              key={issue.id}
              data-testid={`issue-card-${issue.id}`}
              className="flex items-start gap-[0.9vh] border-b border-tv-line px-[1.2vh] py-[0.8vh]"
            >
              <span
                className={clsx(
                  "mt-[0.5vh] h-[1.3vh] w-[1.3vh] shrink-0 rounded-full",
                  issue.is_overdue ? "bg-overdue-500" : ISSUE_STATUS_DOT[issue.workflow_state]
                )}
              />
              <div className="min-w-0">
                <h4 className="truncate text-[1.8vh] font-bold leading-tight text-tv-text">{issue.short_title}</h4>
                <p className="mt-[0.2vh] truncate text-[1.35vh] text-tv-muted">
                  {[issue.area_name, dayLabel(issue.day_of_week), issue.owner].filter(Boolean).join(" · ")}
                  {issue.is_overdue ? <span className="font-semibold text-tv-overdue-label"> · po terminie</span> : null}
                </p>
              </div>
            </article>
          ))
        ) : (
          <p className="px-[1.2vh] py-[1.2vh] text-[1.6vh] text-tv-muted">Brak aktywnych problemów w tym tygodniu.</p>
        )}
      </div>
    </aside>
  );
}
