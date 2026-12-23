import clsx from "clsx";
import { WORKFLOW_CHECKBOXES } from "../lib/constants";
import { CheckIcon } from "./Icons";

// The 4 workflow stages from the physical board:
// W trakcie, Wykonane, Weryfikacja, Czy działa.
// Each one is a role="checkbox" button, so it is keyboard/screen-reader
// friendly and can be toggled in place.
export function StepPipeline({ values, onToggle, disabled = false }) {
  return (
    <div className="grid h-full grid-cols-2 gap-[2px] sm:grid-cols-4" role="group" aria-label="Etapy realizacji">
      {WORKFLOW_CHECKBOXES.map((step) => {
        const done = Boolean(values[step.key]);
        return (
          <button
            key={step.key}
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={step.label}
            data-testid={`step-${step.key}`}
            disabled={disabled}
            onClick={() => onToggle(step.key)}
            className={clsx(
              "flex min-h-[42px] min-w-0 items-center gap-1.5 rounded-[2px] px-2 text-left font-tight text-[15px] min-[1501px]:gap-2 min-[1501px]:px-2.5 font-medium leading-tight transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-wait",
              done ? "bg-ink text-white" : "bg-control text-ink enabled:hover:bg-control-hover"
            )}
          >
            <span
              className={clsx(
                "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[2px]",
                done ? "bg-white text-ink" : "border-2 border-[#8b8aa3] bg-white"
              )}
            >
              {done ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={3.5} /> : null}
            </span>
            <span className="min-w-0">{step.label}</span>
          </button>
        );
      })}
    </div>
  );
}
