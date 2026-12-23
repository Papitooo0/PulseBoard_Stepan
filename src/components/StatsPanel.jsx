import { useEffect, useState } from "react";
import clsx from "clsx";
import { api } from "../lib/api";
import { DAYS, sectionLabel } from "../lib/constants";
import { plural } from "../lib/plural";

// Series of the weekday chart, drawn from the bottom up. Names and colours
// match the KPI tiles above the charts and the plates on the board.
const STATES = [
  { key: "closed_count", label: "Zamknięte", fill: "bg-state-ok-ink text-white" },
  { key: "in_progress_count", label: "W toku", fill: "bg-state-progress text-ink" },
  { key: "new_count", label: "Nowe", fill: "bg-state-new text-white" }
];

const BAR_MAX = 176;

export function StatsPanel({ currentWeekId, toolbar = null }) {
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (!currentWeekId) {
      return undefined;
    }
    let active = true;
    api
      .getStats({ week_id: String(currentWeekId) })
      .then((payload) => {
        if (active) {
          setStats(payload);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      });
    return () => {
      active = false;
    };
  }, [currentWeekId]);

  return (
    <>
      <div className="page-bar">
        <h1 className="page-title">Statystyki</h1>
        <div className="w-full sm:ml-3 sm:w-auto sm:pt-1">{toolbar}</div>
      </div>
      {error ? <p className="message-error">{error}</p> : stats ? <Charts stats={stats} /> : <p className="message-empty">Ładowanie statystyk…</p>}
    </>
  );
}

function Charts({ stats }) {
  const { kpi, bySection, byArea, byDay } = stats;

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-[2px] sm:grid-cols-5">
        <Kpi label="Wszystkie" value={kpi.total} className="col-span-2 bg-mast text-white sm:col-span-1" />
        <Kpi label="Nowe" value={kpi.new_count} className="bg-state-new text-white" />
        <Kpi label="W toku" value={kpi.in_progress_count} className="bg-state-progress text-ink" />
        <Kpi label="Zamknięte" value={kpi.closed_count} className="bg-state-ok-ink text-white" />
        <Kpi label="Po terminie" value={kpi.overdue_count} className="bg-state-late text-state-late-ink" />
      </dl>

      {kpi.total ? (
        <>
          <WeekdayChart byDay={byDay} />
          <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
            <Ranking title="Problemy w sekcjach" rows={bySection.map((row) => ({ ...row, id: row.section, label: sectionLabel(row.section) }))} />
            <Ranking title="Problemy w obszarach" rows={byArea.map((row) => ({ ...row, id: row.area_id, label: row.area }))} />
          </div>
        </>
      ) : (
        <p className="message-empty">W tym tygodniu nie ma jeszcze żadnych problemów.</p>
      )}
    </div>
  );
}

function Kpi({ label, value, className }) {
  return (
    <div className={clsx("flex flex-col justify-between gap-2 rounded-[2px] px-4 pb-3 pt-3", className)}>
      <dt className="text-base font-medium leading-tight">{label}</dt>
      <dd className="text-[44px] font-semibold leading-none">{value || 0}</dd>
    </div>
  );
}

// Stacked columns: one per day, segments by state with the count inside.
function WeekdayChart({ byDay }) {
  const rows = DAYS.map((day) => ({ ...day, ...(byDay.find((row) => row.day_of_week === day.value) || { total: 0 }) }));
  const max = Math.max(...rows.map((row) => row.total));
  const barHeight = (count) => Math.round((count / max) * BAR_MAX);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="section-title">Problemy w dniach tygodnia</h2>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[15px] leading-none text-ink">
          {[...STATES].reverse().map((state) => (
            <li key={state.key} className="flex items-center gap-2">
              <span className={clsx("h-4 w-4 rounded-[2px]", state.fill)} />
              {state.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-7 gap-[2px]">
        {rows.map((row) => (
          <div
            key={row.value}
            tabIndex={0}
            role="img"
            aria-label={`${row.label}: ${daySummary(row)}`}
            className="group relative flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex flex-col items-center justify-end rounded-[2px] bg-tile px-1 pt-8 group-hover:bg-control-hover" style={{ height: BAR_MAX + 56 }}>
              <span className={clsx("mb-1.5 text-lg font-semibold leading-none", row.total ? "text-ink" : "text-soft")}>{row.total}</span>
              <div className="flex w-full max-w-[72px] flex-col-reverse gap-[2px]" style={{ height: barHeight(row.total) }}>
                {STATES.filter((state) => row[state.key]).map((state) => (
                  <div
                    key={state.key}
                    className={clsx("flex min-h-[4px] items-center justify-center overflow-hidden text-sm font-semibold leading-none last:rounded-t-[4px]", state.fill)}
                    style={{ flex: `${row[state.key]} 1 0` }}
                  >
                    {barHeight(row[state.key]) >= 18 ? row[state.key] : null}
                  </div>
                ))}
              </div>
            </div>
            <span className="mt-[2px] rounded-[2px] bg-head py-2 text-center text-base font-medium leading-none">{row.brief}</span>

            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-ink px-3 py-2 text-[15px] leading-snug text-white group-first:left-0 group-first:translate-x-0 group-last:left-auto group-last:right-0 group-last:translate-x-0 group-hover:block group-focus-visible:block">
              <strong className="font-semibold">{row.label}</strong>
              <br />
              {daySummary(row)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function daySummary(row) {
  if (!row.total) {
    return "bez problemów";
  }
  return [
    row.new_count ? plural(row.new_count, "nowy", "nowe", "nowych") : "",
    row.in_progress_count ? `${row.in_progress_count} w toku` : "",
    row.closed_count ? plural(row.closed_count, "zamknięty", "zamknięte", "zamkniętych") : ""
  ]
    .filter(Boolean)
    .join(", ");
}

// Horizontal bars, one hue; the value and the overdue count stand next to them.
function Ranking({ title, rows }) {
  const max = Math.max(...rows.map((row) => row.total));
  return (
    <section className="min-w-0">
      <h2 className="section-title mb-3">{title}</h2>
      <ul className="space-y-[2px]">
        {rows.map((row) => (
          <li
            key={row.id}
            title={`${row.label}: ${daySummary(row)}`}
            className="grid min-h-[38px] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] rounded-[2px] bg-tile py-1.5 pl-3 pr-2 hover:bg-control-hover"
          >
            <span className="font-tight text-base font-medium leading-tight">{row.label}</span>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="h-4 shrink-0 rounded-r-[4px] bg-primary" style={{ width: `${(row.total / max) * 50}%` }} />
              <span className="tabular flex items-center gap-2.5 whitespace-nowrap text-base leading-none">
                <strong className="font-semibold">{row.total}</strong>
                {row.overdue_count ? <span className="rounded-[2px] bg-state-late px-2 py-1 font-tight text-sm font-medium leading-none text-state-late-ink">{row.overdue_count} po terminie</span> : null}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
