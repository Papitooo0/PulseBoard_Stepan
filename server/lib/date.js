import { addDays, formatISO, getISOWeek, getISOWeekYear, parseISO, startOfISOWeek } from "date-fns";

export function getWeekMeta(date = new Date()) {
  const start = startOfISOWeek(date);
  return {
    weekStartDate: formatISO(start, { representation: "date" }),
    isoWeek: getISOWeek(start),
    year: getISOWeekYear(start)
  };
}

export function getWeekDates(weekStartDate) {
  const start = parseISO(weekStartDate);
  return [0, 1, 2, 3, 4].map((offset) =>
    formatISO(addDays(start, offset), { representation: "date" })
  );
}
