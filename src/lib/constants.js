// "short" is used on the TV, "brief" in the office view.
export const DAYS = [
  { value: 1, label: "Poniedziałek", short: "PON", brief: "Pon" },
  { value: 2, label: "Wtorek", short: "WT", brief: "Wt" },
  { value: 3, label: "Środa", short: "ŚR", brief: "Śr" },
  { value: 4, label: "Czwartek", short: "CZW", brief: "Czw" },
  { value: 5, label: "Piątek", short: "PT", brief: "Pt" },
  { value: 6, label: "Sobota", short: "SOB", brief: "Sob" },
  { value: 7, label: "Niedziela", short: "NDZ", brief: "Ndz" }
];

// Magnet colour per cell status. "empty" (no issues) is a green magnet.
export const MAGNET_CLASS = {
  empty: "bg-success-500",
  green: "bg-success-500",
  yellow: "bg-warning-400",
  red: "bg-danger-500"
};

export const ISSUE_STATUS_LABELS = {
  new: "Nowy",
  in_progress: "W toku",
  closed: "Zamknięty"
};

export const ISSUE_STATUS_DOT = {
  new: "bg-danger-500",
  in_progress: "bg-warning-400",
  closed: "bg-success-500"
};

// Office view: a tile filled with the colour of the problem's state.
export const STATE_TILE = {
  new: "bg-state-new text-white",
  in_progress: "bg-state-progress text-ink",
  closed: "bg-white text-ink shadow-[inset_0_0_0_2px_#2b8a57]"
};

export const WORKFLOW_CHECKBOXES = [
  { key: "is_in_progress", label: "W trakcie" },
  { key: "is_done", label: "Wykonane" },
  { key: "is_verified", label: "Weryfikacja" },
  { key: "is_effective", label: "Czy działa" }
];

export const PRIORITY_LABELS = {
  low: "Niski",
  medium: "Średni",
  high: "Wysoki"
};

export const OVERRIDE_OPTIONS = [
  { value: null, label: "Auto", dot: null },
  { value: "green", label: "Zielony", dot: "bg-state-ok" },
  { value: "yellow", label: "Żółty", dot: "bg-state-progress" },
  { value: "red", label: "Czerwony", dot: "bg-state-new" }
];

export function dayLabel(value) {
  return DAYS.find((day) => day.value === Number(value))?.label || "-";
}

// Section names are stored in capitals ("UR, PROJEKTY"). The office view
// shows them in sentence case and keeps short abbreviations: "UR, projekty".
export function sectionLabel(name) {
  const text = String(name || "");
  if (text !== text.toUpperCase()) {
    return text;
  }
  const lowered = text.replace(/\p{L}{4,}/gu, (word) => word.toLowerCase());
  return lowered.charAt(0).toUpperCase() + lowered.slice(1);
}
