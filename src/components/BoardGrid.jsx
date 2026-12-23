import clsx from "clsx";
import { DAYS } from "../lib/constants";
import { formatDayMonth, todayLocal, weekDates } from "../lib/date";
import { BoardCell } from "./BoardCell";

// Board of the TV mode. The office view has its own board (OfficeBoard.jsx).

// The header has an extra leading column for the vertical section labels;
// section rows reuse the same widths so the grid lines align.
const COLS = {
  header: "grid-cols-[3.2vh_clamp(150px,10.5vw,210px)_repeat(7,minmax(0,1fr))]",
  section: "grid-cols-[3.2vh_minmax(0,1fr)]",
  row: "grid-cols-[clamp(150px,10.5vw,210px)_repeat(7,minmax(0,1fr))]"
};

export function BoardGrid({ sections, week, className = "" }) {
  const dates = weekDates(week);
  const today = todayLocal();

  // A flex column, so the 13 rows share the screen height and always fit
  // without scrolling.
  return (
    <div className={clsx("flex w-full flex-col overflow-hidden rounded-[4px] border border-tv-line bg-tv-panel", className)}>
      <div className={clsx("grid shrink-0 border-b border-tv-line-strong bg-tv-head", COLS.header)}>
        <div />
        <div className="flex items-end px-2 pb-1.5 text-[1.3vh] font-bold tracking-[0.16em] text-tv-muted">OBSZAR</div>
        {DAYS.map((day, index) => (
          <div
            key={day.value}
            className={clsx("border-l border-tv-line py-[0.7vh] text-center", dates[index] === today ? "bg-tv-today" : null)}
          >
            <div className="text-[2.1vh] font-bold leading-none text-tv-text">{day.short}</div>
            <div className="tabular mt-[0.3vh] text-[1.3vh] text-tv-muted">{formatDayMonth(dates[index])}</div>
          </div>
        ))}
      </div>

      {sections.map((section) => (
        <div
          key={section.name}
          data-testid="board-section"
          className={clsx("grid min-h-0 border-b border-tv-line-strong last:border-b-0", COLS.section)}
          style={{ flexGrow: section.areas.length, flexBasis: 0 }}
        >
          {/* Label is absolutely positioned so a long vertical name never
              makes a one-row section (e.g. "UR, PROJEKTY") taller. */}
          <div className="relative overflow-hidden border-r border-tv-line bg-tv-head">
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className="whitespace-nowrap text-center text-[clamp(8px,1.15vh,12px)] font-bold uppercase leading-tight tracking-[0.12em] text-tv-muted"
                style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
              >
                {section.name.includes(", ")
                  ? section.name.split(", ").map((part) => (
                      <span key={part} className="block">
                        {part}
                      </span>
                    ))
                  : section.name}
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-col">
            {section.areas.map((area) => (
              <div key={area.id} className={clsx("grid min-h-0 flex-1 basis-0 border-b border-tv-line last:border-b-0", COLS.row)}>
                <div className="flex min-h-0 items-center overflow-hidden px-[1vh] text-[1.55vh] font-semibold leading-[1.15] text-tv-text-2">
                  <span className="line-clamp-3">{area.name}</span>
                </div>

                {area.cells.map((cell) => (
                  <div key={cell.id} className="min-h-0 border-l border-tv-line">
                    <BoardCell cell={cell} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
