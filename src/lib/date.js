function pad(value) {
  return String(value).padStart(2, "0");
}

function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Today's calendar date in the browser's timezone (not UTC), as YYYY-MM-DD.
export function todayLocal() {
  return formatLocalDate(new Date());
}

// 1 = poniedziałek ... 7 = niedziela
export function todayWeekday() {
  return new Date().getDay() || 7;
}

// Turns a stored date or datetime into a YYYY-MM-DD calendar date in the
// browser's timezone. Slicing an ISO timestamp would take the UTC date,
// which in Poland is a day early for anything saved around midnight.
export function toLocalDateInput(value) {
  if (!value) {
    return "";
  }

  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return text;
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? text.slice(0, 10) : formatLocalDate(date);
}

// "2026-12-23" -> "23.12.2026"
export function formatDatePL(value) {
  const iso = toLocalDateInput(value);
  if (!iso) {
    return "-";
  }
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

// The 7 calendar dates (YYYY-MM-DD) of a week starting on week_start_date.
export function weekDates(week) {
  if (!week?.week_start_date) {
    return [];
  }
  const [year, month, day] = week.week_start_date.split("-").map(Number);
  return Array.from({ length: 7 }, (_, offset) => formatLocalDate(new Date(year, month - 1, day + offset)));
}

// "2026-12-23" -> "23.12"
export function formatDayMonth(iso) {
  if (!iso) {
    return "";
  }
  const [, month, day] = iso.split("-");
  return `${day}.${month}`;
}

export function formatWeekLabel(week) {
  return week ? `Tydz. ${week.iso_week}/${week.year}` : "-";
}

// "21.12 – 27.12.2026"
export function formatWeekRange(week) {
  const dates = weekDates(week);
  if (!dates.length) {
    return "";
  }
  return `${formatDayMonth(dates[0])} – ${formatDatePL(dates[6])}`;
}

const MONTHS_GENITIVE = [
  "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
  "lipca", "sierpnia", "września", "października", "listopada", "grudnia"
];

// "21–27 grudnia 2026", "29 czerwca – 5 lipca 2026", "28 grudnia 2026 – 3 stycznia 2027"
export function formatWeekLong(week) {
  const dates = weekDates(week);
  if (!dates.length) {
    return "";
  }
  const [y1, m1, d1] = dates[0].split("-").map(Number);
  const [y2, m2, d2] = dates[6].split("-").map(Number);
  const end = `${d2} ${MONTHS_GENITIVE[m2 - 1]} ${y2}`;
  if (y1 !== y2) {
    return `${d1} ${MONTHS_GENITIVE[m1 - 1]} ${y1} – ${end}`;
  }
  return m1 === m2 ? `${d1}–${end}` : `${d1} ${MONTHS_GENITIVE[m1 - 1]} – ${end}`;
}
