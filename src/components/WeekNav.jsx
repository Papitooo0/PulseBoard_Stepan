import { formatWeekLong } from "../lib/date";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "./Icons";

// Week title with a hidden native select over it, and two arrow buttons.
// On the board the week is the page title; elsewhere it stands next to it.
export function WeekNav({ weeks, week, onSelect, onStep, asTitle = false }) {
  const Title = asTitle ? "h1" : "span";
  return (
    <div className="flex items-center justify-between gap-x-4 sm:justify-start">
      <div className="relative flex flex-col items-start gap-x-4 gap-y-1.5 rounded-[3px] focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-4 sm:flex-row sm:items-center">
        <Title className={asTitle ? "page-title flex items-center gap-1.5" : "flex items-center gap-1 text-lg font-semibold leading-none text-ink"}>
          {week ? `Tydzień ${week.iso_week}` : "Tydzień"}
          <ChevronDownIcon className={asTitle ? "mt-1 h-5 w-5 text-soft" : "h-4 w-4 text-soft"} strokeWidth={2.2} />
        </Title>
        <span className={asTitle ? "page-note tabular sm:pt-1.5" : "tabular text-base leading-none text-soft"}>{formatWeekLong(week)}</span>
        <select
          aria-label="Wybierz tydzień"
          data-testid="week-select"
          value={week?.id ?? ""}
          onChange={(event) => onSelect(Number(event.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-white text-base text-ink opacity-0"
        >
          {weeks.map((item) => (
            <option key={item.id} value={item.id}>
              {`Tydzień ${item.iso_week}, ${formatWeekLong(item)}`}
            </option>
          ))}
        </select>
      </div>

      <div className="flex shrink-0 gap-1">
        <button type="button" onClick={() => onStep(1)} aria-label="Starszy tydzień" title="Starszy tydzień" className="btn h-11 w-11 !px-0 sm:h-9 sm:w-9">
          <ChevronLeftIcon className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </button>
        <button type="button" onClick={() => onStep(-1)} aria-label="Nowszy tydzień" title="Nowszy tydzień" className="btn h-11 w-11 !px-0 sm:h-9 sm:w-9">
          <ChevronRightIcon className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
