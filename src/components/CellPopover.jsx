import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { OVERRIDE_OPTIONS } from "../lib/constants";
import { IssuePlate } from "./IssuePlate";

const GAP = 8;
const HEADER_HEIGHT = 54;

// Small window next to a clicked cell: add a problem, set the cell colour.
// On phones the same content is a sheet at the bottom of the screen (CSS).
export function CellPopover({ hostRef, cell, title, listIssues, onAdd, onEditIssue, onSetColour, onClose }) {
  const ref = useRef(null);
  const addRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Below the cell; above it when there is no room. Always inside the window.
  useLayoutEffect(() => {
    function place() {
      const box = ref.current;
      const anchor = findCellElement(hostRef.current, cell.id);
      if (!box || !anchor) {
        return;
      }
      const host = hostRef.current.getBoundingClientRect();
      const target = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = box;
      const maxLeft = document.documentElement.clientWidth - width - GAP;
      const left = Math.max(GAP, Math.min(target.left, maxLeft));
      const lowest = window.innerHeight - height - GAP;
      let top = target.bottom + GAP;
      if (top > lowest) {
        const above = target.top - GAP - height;
        top = above >= HEADER_HEIGHT + GAP ? above : Math.max(HEADER_HEIGHT + GAP, lowest);
      }
      box.style.setProperty("--pop-x", `${Math.round(left - host.left)}px`);
      box.style.setProperty("--pop-y", `${Math.round(top - host.top)}px`);
    }

    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [hostRef, cell.id, cell.issues.length]);

  useEffect(() => {
    addRef.current?.focus({ preventScroll: true });

    function handleKey(event) {
      if (event.key === "Escape") {
        closeRef.current();
        findCellElement(hostRef.current, cell.id)?.querySelector("[aria-expanded]")?.focus({ preventScroll: true });
      }
    }
    function handlePointer(event) {
      // A click on the same cell is handled by the cell itself.
      const inside = ref.current?.contains(event.target) || findCellElement(hostRef.current, cell.id)?.contains(event.target);
      if (!inside) {
        closeRef.current();
      }
    }
    window.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", handlePointer);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handlePointer);
    };
  }, [hostRef, cell.id]);

  async function setColour(value) {
    setError("");
    setSaving(true);
    try {
      await onSetColour(value);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="cell-pop-shade" />
      <div ref={ref} role="dialog" aria-label={title} data-testid="cell-popover" data-selected-cell-id={cell.id} className="cell-pop">
        <h2 className="mb-3 text-[17px] font-semibold leading-snug text-ink">{title}</h2>

        {listIssues ? (
          <div className="mb-3 flex max-h-[240px] flex-col gap-[2px] overflow-y-auto">
            {cell.issues.map((issue) => (
              <IssuePlate key={issue.id} issue={issue} onOpen={onEditIssue} />
            ))}
          </div>
        ) : null}

        <button ref={addRef} type="button" data-testid="cell-add-issue" onClick={onAdd} className="btn btn-primary w-full">
          Dodaj problem
        </button>

        <p id="cell-colour-label" className="label mb-1.5 mt-3.5">
          Kolor komórki
        </p>
        <div role="group" aria-labelledby="cell-colour-label" data-testid="cell-override" className="segments">
          {OVERRIDE_OPTIONS.map((option) => {
            const active = (cell.manual_override_status || null) === option.value;
            return (
              <button
                key={option.label}
                type="button"
                data-testid={`override-${option.value || "auto"}`}
                aria-pressed={active}
                disabled={saving}
                onClick={() => setColour(option.value)}
                className={clsx("segment !px-1 !py-2 text-sm leading-none", active && "segment-on")}
              >
                {option.dot ? <span className={clsx("h-[9px] w-[9px] shrink-0 rounded-full", option.dot)} /> : null}
                {option.label}
              </button>
            );
          })}
        </div>
        {error ? <p className="message-error mt-3">{error}</p> : null}
      </div>
    </>
  );
}

function findCellElement(host, cellId) {
  return host?.querySelector(`[data-cell-id="${cellId}"]`) || null;
}
