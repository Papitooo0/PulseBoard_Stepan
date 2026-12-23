import { useEffect, useState } from "react";
import { api } from "../lib/api";

export function useBoardData(initialWeekId, tvMode) {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!initialWeekId) {
      return undefined;
    }

    let active = true;
    let timer;

    async function loadFull() {
      try {
        if (!board) {
          setLoading(true);
        }
        const payload = await api.getBoard(initialWeekId);
        if (!active) {
          return;
        }
        setBoard(payload);
        setError("");
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    async function pollStatus() {
      try {
        const payload = await api.getBoardStatus(initialWeekId);
        if (!active) {
          return;
        }
        setBoard((current) => mergeBoardStatus(current, payload));
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active && tvMode) {
          timer = window.setTimeout(pollStatus, 5000);
        }
      }
    }

    loadFull().then(() => {
      if (tvMode) {
        timer = window.setTimeout(pollStatus, 5000);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initialWeekId, tvMode]);

  return { board, setBoard, loading, error };
}

function mergeBoardStatus(current, statusPayload) {
  if (!current) {
    return current;
  }

  const statusByCellId = new Map();
  for (const section of statusPayload.sections || []) {
    for (const area of section.areas || []) {
      for (const cell of area.cells || []) {
        statusByCellId.set(cell.id, cell);
      }
    }
  }

  let anyChange = false;

  const nextSections = current.sections.map((section) => {
    let sectionChanged = false;
    const nextAreas = section.areas.map((area) => {
      let areaChanged = false;
      const nextCells = area.cells.map((cell) => {
        const statusCell = statusByCellId.get(cell.id);
        if (!statusCell) {
          return cell;
        }

        const nextDisplay = statusCell.display_status;
        const nextOverride = statusCell.manual_override_status;
        // The status endpoint sends each issue's id and overdue flag, so the
        // pink "overdue" highlight survives polling in TV mode.
        const nextIssues = statusCell.issues || [];

        const sameStatus =
          cell.display_status === nextDisplay &&
          (cell.manual_override_status || null) === (nextOverride || null) &&
          (cell.issues?.length || 0) === nextIssues.length &&
          (cell.issues || []).every(
            (issue, index) =>
              issue.id === nextIssues[index]?.id &&
              issue.short_title === nextIssues[index]?.short_title &&
              Boolean(issue.is_overdue) === Boolean(nextIssues[index]?.is_overdue)
          );

        if (sameStatus) {
          return cell;
        }

        areaChanged = true;
        return {
          ...cell,
          display_status: nextDisplay,
          manual_override_status: nextOverride,
          issues: nextIssues
        };
      });

      if (!areaChanged) {
        return area;
      }
      sectionChanged = true;
      return { ...area, cells: nextCells };
    });

    if (!sectionChanged) {
      return section;
    }
    anyChange = true;
    return { ...section, areas: nextAreas };
  });

  return anyChange ? { ...current, sections: nextSections } : current;
}
