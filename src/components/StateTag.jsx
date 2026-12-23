import clsx from "clsx";
import { ISSUE_STATUS_LABELS, STATE_TILE } from "../lib/constants";

// Small filled label with the state of a problem, in the board colours.
// state: "new", "in_progress", "closed" or "late" (past its due date).
export function StateTag({ state }) {
  return (
    <span
      className={clsx(
        "inline-block whitespace-nowrap rounded-[3px] px-2.5 py-1.5 font-tight text-sm font-medium leading-none",
        state === "late" ? "bg-state-late text-state-late-ink" : STATE_TILE[state]
      )}
    >
      {state === "late" ? "Po terminie" : ISSUE_STATUS_LABELS[state]}
    </span>
  );
}
