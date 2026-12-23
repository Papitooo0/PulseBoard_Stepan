import { useRef, useState } from "react";
import clsx from "clsx";
import { DAYS, sectionLabel } from "../lib/constants";
import { formatDayMonth, todayLocal, todayWeekday, weekDates } from "../lib/date";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { CellPopover } from "./CellPopover";
import { IssuePlate } from "./IssuePlate";
import { PlusIcon } from "./Icons";

// Board of the office view. Every cell is a tile and a problem fills it with
// the colour of its state. The TV mode has its own board (BoardGrid.jsx).
// Mount with key={week.id}: the open cell and the chosen day belong to a week.

const MAX_PLATES = 3;

// Below this width seven columns are unreadable, so one day is shown at a time.
const NARROW = "(max-width: 1023px)";

export function OfficeBoard({ sections, week, onEditIssue, onAddIssue, onSetColour }) {
  const hostRef = useRef(null);
  const [openCellId, setOpenCellId] = useState(null);
  const narrow = useMediaQuery(NARROW);
  const dates = weekDates(week);
  const today = todayLocal();
  const open = findCell(sections, openCellId);

  function editIssue(issue) {
    setOpenCellId(null);
    onEditIssue(issue);
  }

  const Layout = narrow ? DayBoard : WeekBoard;

  return (
    <div ref={hostRef} className="relative">
      <Layout
        sections={sections}
        dates={dates}
        today={today}
        openCellId={openCellId}
        onOpenCell={(cell) => setOpenCellId((current) => (current === cell.id ? null : cell.id))}
        onEditIssue={editIssue}
      />

      {open ? (
        <CellPopover
          key={open.cell.id}
          hostRef={hostRef}
          cell={open.cell}
          title={cellTitle(open.area, open.cell, dates)}
          listIssues={open.cell.issues.length > MAX_PLATES}
          onAdd={() => {
            setOpenCellId(null);
            onAddIssue({ area_id: open.area.id, day_of_week: open.cell.day_of_week });
          }}
          onEditIssue={editIssue}
          onSetColour={(value) => onSetColour(open.cell.id, value)}
          onClose={() => setOpenCellId(null)}
        />
      ) : null}
    </div>
  );
}

// All seven days side by side. Today's column is wider, the weekend narrower.
function WeekBoard({ sections, dates, today, openCellId, onOpenCell, onEditIssue }) {
  const columns = (todayShare, weekendShare) =>
    DAYS.map((day, index) => {
      const share = dates[index] === today ? todayShare : day.value > 5 ? weekendShare : 1;
      return `minmax(0,${share}fr)`;
    }).join(" ");

  // Row 1 is the header; every area takes one row, a section spans its areas.
  const firstRows = [];
  let nextRow = 2;
  for (const section of sections) {
    firstRows.push(nextRow);
    nextRow += section.areas.length;
  }

  return (
    <div className="board" style={{ "--days": columns(1.25, 0.66), "--days-compact": columns(1.2, 0.62) }}>
      <div className="board-corner">Obszar</div>
      {DAYS.map((day, index) => {
        const isToday = dates[index] === today;
        return (
          <div key={day.value} data-today={isToday ? "1" : undefined} className={clsx("board-day", isToday && "!bg-primary text-white")}>
            <span className="font-semibold">{isToday ? day.label : day.brief}</span>
            <span className={isToday ? "text-[#d9d6fb]" : "text-soft"}>{formatDayMonth(dates[index])}</span>
          </div>
        );
      })}

      {sections.map((section, sectionIndex) => [
        <div
          key={section.name}
          data-testid="board-section"
          className="board-section"
          style={{ gridColumn: 1, gridRow: `${firstRows[sectionIndex]} / span ${section.areas.length}` }}
        >
          {sectionLabel(section.name)}
        </div>,
        ...section.areas.flatMap((area, areaIndex) => {
          const gridRow = firstRows[sectionIndex] + areaIndex;
          return [
            <div key={`area-${area.id}`} className="board-area" style={{ gridColumn: 2, gridRow }}>
              {area.name}
            </div>,
            ...area.cells.map((cell) => (
              <Cell
                key={cell.id}
                cell={cell}
                area={area}
                dates={dates}
                today={today}
                selected={cell.id === openCellId}
                style={{ gridColumn: cell.day_of_week + 2, gridRow }}
                onOpenCell={onOpenCell}
                onEditIssue={onEditIssue}
              />
            ))
          ];
        })
      ])}
    </div>
  );
}

function DayBoard({ sections, dates, today, openCellId, onOpenCell, onEditIssue }) {
  const [day, setDay] = useState(() => (dates.includes(today) ? todayWeekday() : 1));

  return (
    <div className="tabular">
      <div className="sticky z-10 mb-2 grid grid-cols-7 gap-[2px] bg-white py-1" style={{ top: "var(--mast-height)" }}>
        {DAYS.map((item, index) => {
          const active = item.value === day;
          const isToday = dates[index] === today;
          return (
            <button
              key={item.value}
              type="button"
              aria-label={item.label}
              aria-pressed={active}
              onClick={() => setDay(item.value)}
              className={clsx(
                "rounded-[2px] py-2 text-center leading-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                active ? "bg-primary text-white" : "bg-head text-ink",
                isToday && !active && "shadow-[inset_0_-3px_0_#4338ca]"
              )}
            >
              <span className="block text-base font-semibold">{item.brief}</span>
              <span className={clsx("block text-[13px]", active ? "text-[#d9d6fb]" : "text-soft")}>{formatDayMonth(dates[index])}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        {sections.map((section) => (
          <section key={section.name} data-testid="board-section" className="space-y-[2px]">
            <h2 className="rounded-[2px] bg-mast px-3 py-2 text-base font-semibold leading-tight text-white">{sectionLabel(section.name)}</h2>
            {section.areas.map((area) => {
              const cell = area.cells.find((item) => item.day_of_week === day);
              return cell ? (
                <div key={area.id} className="grid min-h-[56px] grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-[2px]">
                  <div className="board-area">{area.name}</div>
                  <Cell
                    cell={cell}
                    area={area}
                    dates={dates}
                    today={today}
                    selected={cell.id === openCellId}
                    onOpenCell={onOpenCell}
                    onEditIssue={onEditIssue}
                  />
                </div>
              ) : null;
            })}
          </section>
        ))}
      </div>
    </div>
  );
}

const MANUAL_COLOUR = {
  green: { tile: "bg-state-ok text-white", name: "zielony" },
  yellow: { tile: "bg-state-progress text-ink", name: "żółty" },
  red: { tile: "bg-state-new text-white", name: "czerwony" }
};

function Cell({ cell, area, dates, today, selected, style, onOpenCell, onEditIssue }) {
  const date = dates[cell.day_of_week - 1];
  const manual = MANUAL_COLOUR[cell.manual_override_status] || null;
  const name = cellTitle(area, cell, dates);
  const plates = cell.issues.slice(0, MAX_PLATES);
  const rest = cell.issues.length - plates.length;
  const empty = cell.issues.length === 0;
  const calm = date > today ? "bg-tile" : date === today ? "bg-state-ok-today" : "bg-state-ok-soft";

  return (
    <div
      data-testid={`board-cell-${cell.id}`}
      data-cell-id={cell.id}
      data-day-of-week={cell.day_of_week}
      data-display-status={cell.display_status}
      title={manual ? `Kolor komórki ustawiony ręcznie: ${manual.name}` : undefined}
      style={style}
      // A colour set by hand frames the plates, or fills an empty cell.
      className={clsx("cell", manual && !empty && `p-1 ${manual.tile}`, selected && "cell-selected")}
    >
      {empty ? (
        <button
          type="button"
          aria-label={`${name}: ${manual ? `kolor ustawiony ręcznie, ${manual.name}` : "bez problemów"}. Dodaj problem lub zmień kolor`}
          aria-expanded={selected}
          onClick={() => onOpenCell(cell)}
          className={clsx("cell-empty", manual ? manual.tile : calm)}
        >
          {manual ? "Kolor ręczny" : <PlusIcon className="h-5 w-5" />}
        </button>
      ) : (
        <>
          {plates.map((issue, index) => (
            <IssuePlate key={issue.id} issue={issue} first={index === 0} onOpen={onEditIssue} />
          ))}
          {rest > 0 ? (
            <button type="button" className="cell-rest" onClick={() => onOpenCell(cell)}>
              +{rest} więcej
            </button>
          ) : null}
          <button
            type="button"
            className="cell-more"
            aria-label={`${name}: dodaj problem lub zmień kolor`}
            aria-expanded={selected}
            title="Dodaj problem lub zmień kolor"
            onClick={() => onOpenCell(cell)}
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );
}

function cellTitle(area, cell, dates) {
  const day = DAYS[cell.day_of_week - 1];
  return `${area.name}, ${day.label.toLowerCase()} ${formatDayMonth(dates[cell.day_of_week - 1])}`;
}

function findCell(sections, cellId) {
  if (!cellId) {
    return null;
  }
  for (const section of sections) {
    for (const area of section.areas) {
      const cell = area.cells.find((item) => item.id === cellId);
      if (cell) {
        return { area, cell };
      }
    }
  }
  return null;
}
