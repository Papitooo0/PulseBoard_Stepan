import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { api } from "./lib/api";
import { useBoardData } from "./hooks/useBoardData";
import { useIssueEditor } from "./hooks/useIssueEditor";
import { BoardGrid } from "./components/BoardGrid";
import { OfficeBoard } from "./components/OfficeBoard";
import { IssueTable } from "./components/IssueTable";
import { TvIssueList } from "./components/TvIssueList";
import { StatsPanel } from "./components/StatsPanel";
import { IssueListPage } from "./components/IssueListPage";
import { TopicsPage } from "./components/TopicsPage";
import { Logo } from "./components/Logo";
import { StateTag } from "./components/StateTag";
import { WeekNav } from "./components/WeekNav";
import { formatWeekLabel, formatWeekRange, todayWeekday } from "./lib/date";

const VIEWS = [
  { key: "board", label: "Tablica" },
  { key: "topics", label: "Tematy" },
  { key: "archive", label: "Archiwum" },
  { key: "stats", label: "Statystyki" },
  { key: "issues", label: "Problemy" }
];

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const tvMode = params.get("mode") === "tv";
  // TV theme: dark by default, light with ?mode=tv&theme=light.
  const tvTheme = params.get("theme") === "light" ? "light" : "dark";
  const initialView = VIEWS.some((item) => item.key === params.get("page")) ? params.get("page") : "board";

  const [view, setView] = useState(initialView);
  const [weeks, setWeeks] = useState([]);
  const [currentWeekId, setCurrentWeekId] = useState(null);
  const [areas, setAreas] = useState([]);
  const [issues, setIssues] = useState([]);
  const [archiveIssues, setArchiveIssues] = useState([]);
  const [activeIssues, setActiveIssues] = useState([]);
  const [openTopicsCount, setOpenTopicsCount] = useState(0);
  const [filters, setFilters] = useState({
    week_id: "",
    search: "",
    section: "",
    area_id: "",
    day_of_week: "",
    status: "",
    due_state: ""
  });
  const [error, setError] = useState("");

  const { board, setBoard, loading, error: boardError } = useBoardData(currentWeekId, tvMode);

  useEffect(() => {
    async function boot() {
      try {
        const [weeksPayload, areasPayload] = await Promise.all([api.getWeeks(), api.getAreas()]);
        setWeeks(weeksPayload.weeks);
        setCurrentWeekId(weeksPayload.currentWeekId);
        setAreas(areasPayload);
        if (!tvMode) {
          const topicsPayload = await api.getTopics("open").catch(() => []);
          setOpenTopicsCount(topicsPayload.length);
        }
      } catch (err) {
        setError(err.message);
      }
    }

    boot();
  }, []);

  useEffect(() => {
    if (!currentWeekId) {
      return;
    }

    if (tvMode) {
      loadActiveIssues(currentWeekId);
    } else {
      loadIssues(currentWeekId);
    }
  }, [currentWeekId]);

  useEffect(() => {
    if (!tvMode) {
      loadArchiveIssues();
    }
  }, [filters]);

  useEffect(() => {
    if (!tvMode) {
      return undefined;
    }

    let wakeLock = null;
    let cancelled = false;

    async function tryWakeLock() {
      try {
        if ("wakeLock" in navigator && navigator.wakeLock?.request) {
          wakeLock = await navigator.wakeLock.request("screen");
          wakeLock.addEventListener("release", () => {
            wakeLock = null;
          });
        }
      } catch {
        // ignore
      }
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        tryWakeLock();
      } else if (wakeLock) {
        wakeLock.release().catch(() => {});
        wakeLock = null;
      }
    }

    function handleKeydown(event) {
      if (event.key?.toLowerCase?.() !== "f") {
        return;
      }
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    tryWakeLock();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("keydown", handleKeydown);

    const timer = window.setInterval(async () => {
      try {
        const payload = await api.getWeeks();
        if (cancelled) {
          return;
        }
        if (payload.currentWeekId !== currentWeekId) {
          setWeeks(payload.weeks);
          setCurrentWeekId(payload.currentWeekId);
          return;
        }
        // The board polls its own status; the active-issues panel next to
        // it needs refreshing too, or new/closed issues never show on the TV.
        const activePayload = await api.getActiveIssues(currentWeekId);
        if (!cancelled) {
          setActiveIssues(activePayload);
        }
      } catch {
        return;
      }
    }, 5000);

    return () => {
      if (wakeLock) {
        wakeLock.release().catch(() => {});
        wakeLock = null;
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("keydown", handleKeydown);
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [tvMode, currentWeekId]);

  async function loadBoard(weekId = currentWeekId) {
    if (!weekId) {
      return;
    }

    setBoard(await api.getBoard(weekId));
  }

  // Issues of the selected week (the "Problemy" page).
  async function loadIssues(weekId = currentWeekId) {
    try {
      const payload = await api.getIssues({ week_id: weekId });
      setIssues(payload);
    } catch (err) {
      setError(err.message);
    }
  }

  // The archive searches across all weeks unless a week filter is chosen.
  async function loadArchiveIssues() {
    try {
      const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ""));
      if (!query.week_id) {
        query.latest_only = "1";
      }
      const payload = await api.getIssues(query);
      setArchiveIssues(payload);
    } catch (err) {
      setError(err.message);
    }
  }

  // Problems listed next to the board in TV mode.
  async function loadActiveIssues(weekId) {
    try {
      const payload = await api.getActiveIssues(weekId);
      setActiveIssues(payload);
    } catch (err) {
      setError(err.message);
    }
  }

  async function reloadAll() {
    await Promise.all([loadBoard(), loadIssues(), loadArchiveIssues()]);
  }

  const editor = useIssueEditor({ areas, weekId: currentWeekId, onSaved: reloadAll });

  // From the header button the area is picked in the form and the day is today.
  function openNewIssue(prefill = { day_of_week: todayWeekday() }) {
    editor.openIssue({ week_id: currentWeekId, ...prefill });
  }

  async function setCellColour(cellId, value) {
    await api.setOverride(cellId, value);
    await reloadAll();
  }

  function handleViewChange(nextView) {
    setView(nextView);
    const nextParams = new URLSearchParams(window.location.search);
    if (nextView === "board") {
      nextParams.delete("page");
    } else {
      nextParams.set("page", nextView);
    }
    const nextQuery = nextParams.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`);
  }

  function handleTvMode() {
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set("mode", "tv");
    nextParams.delete("page");
    window.location.href = `${window.location.pathname}?${nextParams.toString()}`;
  }

  const sections = useMemo(() => board?.sections ?? [], [board]);
  const sectionNames = useMemo(() => [...new Set(areas.map((area) => area.section))], [areas]);
  const activeWeekIndex = weeks.findIndex((week) => week.id === currentWeekId);
  const activeWeek = weeks[activeWeekIndex];

  async function selectRelativeWeek(offset) {
    const nextWeek = weeks[activeWeekIndex + offset];
    if (nextWeek) {
      setCurrentWeekId(nextWeek.id);
      return;
    }

    // Newer than the newest known week: no future week exists yet (only the
    // current and previous week are created automatically), so create it.
    if (offset === -1) {
      try {
        const payload = await api.ensureNextWeek();
        setWeeks(payload.weeks);
        setCurrentWeekId(payload.weekId);
      } catch (err) {
        setError(err.message);
      }
    }
  }

  const weekNav = (
    <WeekNav weeks={weeks} week={activeWeek} onSelect={setCurrentWeekId} onStep={selectRelativeWeek} asTitle={view === "board"} />
  );

  if (tvMode) {
    return (
      <main
        data-tv-theme={tvTheme}
        className={clsx(
          "flex h-screen w-screen flex-col gap-[0.8vh] overflow-hidden bg-tv-bg p-[0.8vh] text-tv-text-2",
          tvTheme === "light" ? "tv-theme-light" : "tv-theme-dark"
        )}
      >
        <header className="flex shrink-0 items-center justify-between px-[0.6vh]">
          <div className="flex items-center">
            <Logo tv />
          </div>
          <div className="flex items-baseline gap-[1.6vh]">
            <span className="tabular text-[2.6vh] font-bold text-tv-text">{formatWeekLabel(board?.week || activeWeek)}</span>
            <span className="tabular text-[1.7vh] text-tv-muted">{formatWeekRange(board?.week || activeWeek)}</span>
          </div>
        </header>

        {loading || !board ? (
          <div className="grid flex-1 place-items-center text-[2.4vh] text-tv-muted">Ładowanie tablicy…</div>
        ) : (
          // The issue panel needs ~480px; below 1600px wide it would squeeze
          // the board unreadable, so there the board takes the full screen.
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-[0.8vh] min-[1600px]:grid-cols-[minmax(0,1fr)_22vw]">
            <BoardGrid sections={sections} week={board.week} className="h-full min-h-0" />
            <TvIssueList activeIssues={activeIssues} className="hidden h-full min-[1600px]:flex" />
          </div>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* On phones the header has two rows: the first one scrolls away and the
          tabs stay on screen (--mast-height in styles.css). */}
      <header className="sticky -top-12 z-30 bg-mast text-white md:top-0">
        <div className="gutter flex flex-wrap items-center md:h-[54px] md:flex-nowrap md:gap-x-11">
          <button
            type="button"
            data-testid="logo-home"
            onClick={() => handleViewChange("board")}
            aria-label="Stepan – przejdź do tablicy"
            title="Przejdź do tablicy"
            className="flex h-12 shrink-0 items-center rounded-[3px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Logo />
          </button>

          <nav
            aria-label="Widoki"
            className="order-last -mx-4 flex h-11 w-[calc(100%+2rem)] gap-6 overflow-x-auto px-4 sm:-mx-5 sm:w-[calc(100%+2.5rem)] sm:px-5 md:order-none md:mx-0 md:h-full md:w-auto md:gap-7 md:px-0"
          >
            {VIEWS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleViewChange(item.key)}
                aria-current={view === item.key ? "page" : undefined}
                className={clsx(
                  "flex shrink-0 items-center gap-2 text-[15.5px] transition-colors focus:outline-none focus-visible:underline focus-visible:underline-offset-4",
                  view === item.key
                    ? "font-semibold text-white shadow-[inset_0_-4px_0_#ffffff]"
                    : "font-medium text-mast-soft hover:text-white"
                )}
              >
                {item.label}
                {item.key === "topics" && openTopicsCount > 0 ? (
                  <span
                    data-testid="topics-badge"
                    title="Tematy do omówienia"
                    className="tabular min-w-[20px] rounded-[3px] bg-white px-1.5 py-1 text-center text-[13px] font-semibold leading-none text-mast"
                  >
                    {openTopicsCount}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleTvMode}
            title="Widok na telewizor w hali"
            className="ml-auto flex h-12 shrink-0 items-center rounded-[3px] text-[15.5px] font-medium text-mast-soft hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Tryb TV
          </button>
        </div>
      </header>

      <main className={view === "board" ? "gutter pb-6 lg:pb-1.5" : "gutter pb-6"}>
        {error || boardError ? <p className="message-error mt-3">{error || boardError}</p> : null}

        {view === "board" ? (
          <>
            <div className="page-bar">
              <div className="w-full sm:w-auto">{weekNav}</div>
              <Legend />
              <button
                type="button"
                data-testid="add-issue"
                onClick={() => openNewIssue()}
                className="btn btn-primary w-full sm:ml-auto sm:w-auto min-[1400px]:ml-0"
              >
                Dodaj problem
              </button>
            </div>
            {loading || !board ? (
              <p className="message-empty">Ładowanie tablicy…</p>
            ) : (
              <OfficeBoard
                key={board.week.id}
                sections={sections}
                week={board.week}
                onEditIssue={editor.openIssue}
                onAddIssue={openNewIssue}
                onSetColour={setCellColour}
              />
            )}
          </>
        ) : view === "topics" ? (
          <TopicsPage areas={areas} weekId={currentWeekId} onIssuesChanged={reloadAll} onTopicsChanged={setOpenTopicsCount} />
        ) : view === "archive" ? (
          <IssueTable
            issues={archiveIssues}
            areas={areas}
            sections={sectionNames}
            weeks={weeks}
            filters={filters}
            onFiltersChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
            onIssuesChanged={reloadAll}
          />
        ) : view === "issues" ? (
          <IssueListPage issues={issues} areas={areas} weekId={currentWeekId} toolbar={weekNav} onIssuesChanged={reloadAll} />
        ) : (
          <StatsPanel currentWeekId={currentWeekId} toolbar={weekNav} />
        )}
      </main>

      {editor.modal}
    </div>
  );
}

// What the tile colours mean.
function Legend() {
  return (
    <div className="order-last flex w-full flex-wrap items-center gap-2 min-[1400px]:order-none min-[1400px]:ml-auto min-[1400px]:w-auto">
      <span className="mr-1 flex items-center gap-2 font-tight text-sm font-medium leading-none">
        <span className="h-[22px] w-[22px] rounded-[2px] bg-state-ok-soft" />
        Bez problemów
      </span>
      <StateTag state="new" />
      <StateTag state="in_progress" />
      <StateTag state="late" />
      <StateTag state="closed" />
    </div>
  );
}
