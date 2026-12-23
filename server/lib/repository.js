import { addWeeks, parseISO } from "date-fns";
import { db } from "../db/connection.js";
import { AREA_SEED, DAYS, normalizeName } from "../db/data.js";
import { getWeekMeta } from "./date.js";
import {
  computeCellStatus,
  computeIssueOverdue,
  getIssueWorkflowState,
  isIssueClosed
} from "./status.js";

const upsertWeekStmt = db.prepare(`
  INSERT INTO weeks (week_start_date, iso_week, year)
  VALUES (@week_start_date, @iso_week, @year)
  ON CONFLICT(week_start_date) DO UPDATE SET
    iso_week = excluded.iso_week,
    year = excluded.year
`);

const getWeekByStartStmt = db.prepare(`SELECT * FROM weeks WHERE week_start_date = ?`);
const getWeekByIdStmt = db.prepare(`SELECT * FROM weeks WHERE id = ?`);
const getAreaByIdentityStmt = db.prepare(`
  SELECT * FROM areas WHERE section = ? AND name = ?
`);
const renameAreaStmt = db.prepare(`
  UPDATE areas
  SET section = ?, name = ?, sort_order = ?, is_active = 1
  WHERE id = ?
`);
const insertAreaStmt = db.prepare(`
  INSERT INTO areas (section, name, sort_order, is_active)
  VALUES (?, ?, ?, 1)
`);
const updateAreaStmt = db.prepare(`
  UPDATE areas
  SET sort_order = ?, is_active = 1
  WHERE id = ?
`);
const upsertCellStmt = db.prepare(`
  INSERT INTO board_cells (week_id, area_id, day_of_week, computed_status, manual_override_status, notes)
  VALUES (@week_id, @area_id, @day_of_week, @computed_status, @manual_override_status, @notes)
  ON CONFLICT(week_id, area_id, day_of_week) DO NOTHING
`);

export function ensureAreas() {
  const tx = db.transaction(() => {
    const allAreas = db.prepare(`SELECT * FROM areas`).all();
    for (const [section, name, sortOrder] of AREA_SEED) {
      const existing = getAreaByIdentityStmt.get(section, name);
      if (existing) {
        updateAreaStmt.run(sortOrder, existing.id);
        continue;
      }

      const legacy = allAreas.find(
        (area) => normalizeName(area.section) === normalizeName(section) && normalizeName(area.name) === normalizeName(name)
      );
      if (legacy) {
        renameAreaStmt.run(section, name, sortOrder, legacy.id);
      } else {
        insertAreaStmt.run(section, name, sortOrder);
      }
    }
  });
  tx();
}

export function ensureWeek(date = new Date(), { carryOver = true } = {}) {
  const meta = getWeekMeta(date);
  upsertWeekStmt.run({
    week_start_date: meta.weekStartDate,
    iso_week: meta.isoWeek,
    year: meta.year
  });

  const week = getWeekByStartStmt.get(meta.weekStartDate);
  ensureBoardCells(week.id);

  // Carry-over runs once per week, and only once that week has actually
  // started. A future week created early (ensureNextWeek) still gets its
  // carry-over later, when it becomes the current week.
  const currentWeekStart = getWeekMeta(new Date()).weekStartDate;
  if (carryOver && !week.carried_over && week.week_start_date <= currentWeekStart) {
    carryOverOpenIssues(week);
    db.prepare(`UPDATE weeks SET carried_over = 1 WHERE id = ?`).run(week.id);
    week.carried_over = 1;
  }
  return week;
}

export function ensureBoardCells(weekId) {
  const areas = getAreas();
  const tx = db.transaction(() => {
    for (const area of areas) {
      for (const day of DAYS) {
        upsertCellStmt.run({
          week_id: weekId,
          area_id: area.id,
          day_of_week: day.value,
          computed_status: "green",
          manual_override_status: null,
          notes: null
        });
      }
    }
  });
  tx();
}

export function ensureSurroundingWeeks() {
  const currentStart = getWeekMeta(new Date()).weekStartDate;
  const currentDate = parseISO(currentStart);
  const previous = ensureWeek(addWeeks(currentDate, -1));
  const current = ensureWeek(currentDate);
  return { previous, current };
}

// Lazily creates the calendar week after the latest known one, so users can
// page forward with "nowszy tydzien" to check for anything planned ahead,
// even though future weeks are never created automatically. Carry-over is
// intentionally skipped: that week hasn't happened yet, so it should start
// as a genuinely empty board, not pre-populated with clones of problems
// that are merely still unresolved today.
export function ensureNextWeek() {
  const latest = db.prepare(`
    SELECT * FROM weeks ORDER BY week_start_date DESC LIMIT 1
  `).get();

  const baseDate = latest ? addWeeks(parseISO(latest.week_start_date), 1) : new Date();
  return ensureWeek(baseDate, { carryOver: false });
}

export function getAreas() {
  return db.prepare(`
    SELECT * FROM areas
    WHERE is_active = 1
    ORDER BY sort_order ASC
  `).all();
}

export function getWeeks() {
  return db.prepare(`
    SELECT * FROM weeks
    ORDER BY week_start_date DESC
  `).all();
}

export function getCurrentWeek() {
  return ensureWeek(new Date());
}

export function getWeek(id) {
  return getWeekByIdStmt.get(id);
}

export function getIssues(filters = {}) {
  const params = {
    search: filters.search ? `%${filters.search}%` : null,
    section: filters.section || null,
    area_id: filters.area_id || null,
    day_of_week: filters.day_of_week || null,
    status: filters.status || null,
    owner: filters.owner ? `%${filters.owner}%` : null,
    week_id: filters.week_id || null,
    due_state: filters.due_state || null,
    active_only: filters.active_only ? 1 : 0,
    latest_only: filters.latest_only ? 1 : 0
  };

  const rows = db.prepare(`
    SELECT
      issues.*,
      areas.name AS area_name,
      areas.section AS section_name,
      weeks.week_start_date,
      weeks.iso_week,
      weeks.year,
      (SELECT COUNT(*) FROM issues AS children WHERE children.source_issue_id = issues.id) AS child_count
    FROM issues
    JOIN areas ON areas.id = issues.area_id
    JOIN weeks ON weeks.id = issues.week_id
    WHERE issues.archived = 0
      AND (@week_id IS NULL OR issues.week_id = @week_id)
      AND (@section IS NULL OR areas.section = @section)
      AND (@area_id IS NULL OR issues.area_id = @area_id)
      AND (@day_of_week IS NULL OR issues.day_of_week = @day_of_week)
      AND (@owner IS NULL OR issues.owner LIKE @owner)
      AND (
        @search IS NULL
        OR issues.short_title LIKE @search
        OR IFNULL(issues.problem_description, '') LIKE @search
      )
    ORDER BY issues.updated_at DESC
  `).all(params);

  const origins = buildOriginLookup();

  return rows
    .map((row) => ({ ...enrichIssue(row), ...origins(row) }))
    .filter((row) => {
      if (params.active_only && (row.is_closed || row.child_count > 0)) {
        return false;
      }

      // Carry-over keeps one copy of an open issue per week. Across weeks,
      // show only the newest copy so the same problem is listed once.
      if (params.latest_only && row.child_count > 0) {
        return false;
      }

      if (params.status && params.status !== row.workflow_state) {
        return false;
      }

      if (!params.due_state) {
        return true;
      }

      return params.due_state === "overdue" ? row.is_overdue : !row.is_overdue;
    })
    .sort((left, right) => {
      const order = { new: 0, in_progress: 1, closed: 2 };
      const stageDiff = order[left.workflow_state] - order[right.workflow_state];
      if (stageDiff !== 0) {
        return stageDiff;
      }

      const leftDue = left.due_date || "9999-99-99";
      const rightDue = right.due_date || "9999-99-99";
      if (leftDue !== rightDue) {
        return leftDue.localeCompare(rightDue);
      }

      return String(right.updated_at).localeCompare(String(left.updated_at));
    });
}

export function getIssue(id) {
  const issue = db.prepare(`
    SELECT issues.*, areas.name AS area_name, areas.section AS section_name
    FROM issues
    JOIN areas ON areas.id = issues.area_id
    WHERE issues.id = ?
  `).get(id);

  return issue ? enrichIssue(issue) : null;
}

export function createIssue(input) {
  const normalized = normalizeIssuePayload(input);

  // Backend-level dedupe for double-submit / retry scenarios.
  const existing = db.prepare(`
    SELECT id
    FROM issues
    WHERE archived = 0
      AND week_id = @week_id
      AND area_id = @area_id
      AND day_of_week = @day_of_week
      AND short_title = @short_title
      AND reported_at = @reported_at
    ORDER BY id DESC
    LIMIT 1
  `).get(normalized);

  if (existing?.id) {
    refreshBoardCell(input.week_id, input.area_id, input.day_of_week);
    return getIssue(existing.id);
  }

  const result = db.prepare(`
    INSERT INTO issues (
      week_id, source_issue_id, area_id, day_of_week, reported_at, reported_by, short_title,
      is_in_progress, is_done, is_verified, is_effective,
      problem_description, action_required, owner, due_date, status,
      verification_status, effectiveness_status, priority, notes, archived,
      created_at, updated_at
    )
    VALUES (
      @week_id, @source_issue_id, @area_id, @day_of_week, @reported_at, @reported_by, @short_title,
      @is_in_progress, @is_done, @is_verified, @is_effective,
      @problem_description, @action_required, @owner, @due_date, @status,
      @verification_status, @effectiveness_status, @priority, @notes, 0,
      datetime('now'), datetime('now')
    )
  `).run(normalized);

  refreshBoardCell(input.week_id, input.area_id, input.day_of_week);
  return getIssue(result.lastInsertRowid);
}

export function updateIssue(id, input) {
  const previous = getIssue(id);
  db.prepare(`
    UPDATE issues
    SET
      week_id = @week_id,
      area_id = @area_id,
      day_of_week = @day_of_week,
      reported_at = @reported_at,
      reported_by = @reported_by,
      short_title = @short_title,
      is_in_progress = @is_in_progress,
      is_done = @is_done,
      is_verified = @is_verified,
      is_effective = @is_effective,
      problem_description = @problem_description,
      action_required = @action_required,
      owner = @owner,
      due_date = @due_date,
      status = @status,
      verification_status = @verification_status,
      effectiveness_status = @effectiveness_status,
      priority = @priority,
      notes = @notes,
      updated_at = datetime('now')
    WHERE id = @id
  `).run({ ...normalizeIssuePayload(input), id });

  const updated = getIssue(id);
  refreshBoardForWeek(updated.week_id);
  // Moving an issue to another week must refresh the cell it left, too.
  if (previous && previous.week_id !== updated.week_id) {
    refreshBoardForWeek(previous.week_id);
  }
  return updated;
}

// Deletes a problem everywhere: carry-over keeps one copy per week, so the
// whole chain (original + all weekly copies) is archived (soft delete).
export function deleteIssue(id) {
  const all = db.prepare(`SELECT id, source_issue_id, week_id FROM issues WHERE archived = 0`).all();
  const byId = new Map(all.map((issue) => [issue.id, issue]));
  if (!byId.has(id)) {
    return null;
  }

  let root = byId.get(id);
  const seen = new Set();
  while (root.source_issue_id && byId.has(root.source_issue_id) && !seen.has(root.id)) {
    seen.add(root.id);
    root = byId.get(root.source_issue_id);
  }

  const chain = [root];
  for (let index = 0; index < chain.length; index += 1) {
    for (const issue of all) {
      if (issue.source_issue_id === chain[index].id && !chain.includes(issue)) {
        chain.push(issue);
      }
    }
  }

  const archiveStmt = db.prepare(`UPDATE issues SET archived = 1, updated_at = datetime('now') WHERE id = ?`);
  db.transaction(() => {
    for (const issue of chain) {
      archiveStmt.run(issue.id);
    }
  })();

  for (const weekId of new Set(chain.map((issue) => issue.week_id))) {
    refreshBoardForWeek(weekId);
  }

  return { deleted: chain.length };
}

export function setCellOverride(cellId, manualOverrideStatus) {
  const existing = db.prepare(`SELECT id FROM board_cells WHERE id = ?`).get(cellId);
  if (!existing) {
    return null;
  }

  db.prepare(`
    UPDATE board_cells
    SET manual_override_status = ?, computed_status = computed_status
    WHERE id = ?
  `).run(manualOverrideStatus, cellId);

  const cell = db.prepare(`SELECT * FROM board_cells WHERE id = ?`).get(cellId);
  refreshBoardCell(cell.week_id, cell.area_id, cell.day_of_week);
  return db.prepare(`
    SELECT board_cells.*, areas.name AS area_name, areas.section AS section_name
    FROM board_cells
    JOIN areas ON areas.id = board_cells.area_id
    WHERE board_cells.id = ?
  `).get(cellId);
}

export function getBoardWeek(weekId) {
  const week = getWeek(weekId);
  const areas = getAreas();
  const cells = db.prepare(`
    SELECT
      board_cells.*,
      areas.name AS area_name,
      areas.section AS section_name
    FROM board_cells
    JOIN areas ON areas.id = board_cells.area_id
    WHERE board_cells.week_id = ?
    ORDER BY areas.sort_order ASC, board_cells.day_of_week ASC
  `).all(weekId);

  const issues = getIssues({ week_id: weekId });
  const issuesMap = new Map();

  for (const issue of issues) {
    const key = `${issue.area_id}-${issue.day_of_week}`;
    const bucket = issuesMap.get(key) || [];
    bucket.push({ ...issue, is_overdue: computeIssueOverdue(issue) });
    issuesMap.set(key, bucket);
  }

  const boardAreas = areas.map((area) => {
    const areaCells = cells
      .filter((cell) => cell.area_id === area.id)
      .map((cell) => {
        const cellIssues = issuesMap.get(`${area.id}-${cell.day_of_week}`) || [];
        return {
          ...cell,
          display_status: computeCellStatus(cellIssues, cell.manual_override_status),
          issues: cellIssues
        };
      });

    return {
      ...area,
      cells: areaCells
    };
  });

  const sections = [];
  const sectionMap = new Map();
  for (const area of boardAreas) {
    if (!sectionMap.has(area.section)) {
      const section = {
        name: area.section,
        areas: []
      };
      sections.push(section);
      sectionMap.set(area.section, section);
    }
    sectionMap.get(area.section).areas.push(area);
  }

  return { week, sections, issues };
}

// Slim payload for TV polling. Built from the same data as getBoardWeek so
// statuses, issue order and overdue flags always match the full board.
export function getBoardStatus(weekId) {
  const week = getWeek(weekId);
  if (!week) {
    return null;
  }

  const board = getBoardWeek(weekId);
  const sections = board.sections.map((section) => ({
    name: section.name,
    areas: section.areas.map((area) => ({
      id: area.id,
      name: area.name,
      cells: area.cells.map((cell) => ({
        id: cell.id,
        day_of_week: cell.day_of_week,
        display_status: cell.display_status,
        manual_override_status: cell.manual_override_status,
        issue_titles: cell.issues.map((issue) => issue.short_title),
        issues: cell.issues.map((issue) => ({
          id: issue.id,
          short_title: issue.short_title,
          is_overdue: issue.is_overdue
        })),
        overdue_count: cell.issues.filter((issue) => issue.is_overdue).length
      }))
    }))
  }));

  return { week, sections };
}

export function getSectionWeekIssues(weekId, sectionName) {
  return getIssues({ week_id: weekId, section: sectionName });
}

export function getStats({ weekId = null } = {}) {
  const params = { weekId: weekId || null };

  const kpi = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN (i.is_in_progress = 0 AND i.is_done = 0) THEN 1 ELSE 0 END) AS new_count,
      SUM(CASE WHEN ((i.is_in_progress = 1 OR i.is_done = 1) AND NOT (i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)) THEN 1 ELSE 0 END) AS in_progress_count,
      SUM(CASE WHEN (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1) THEN 1 ELSE 0 END) AS closed_count,
      SUM(
        CASE
          WHEN i.due_date IS NOT NULL
            AND date(i.due_date) < date('now', 'localtime')
            AND NOT (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)
          THEN 1 ELSE 0
        END
      ) AS overdue_count
    FROM issues i
    WHERE i.archived = 0
      AND (@weekId IS NULL OR i.week_id = @weekId)
  `).get(params);

  const bySection = db.prepare(`
    SELECT
      a.section AS section,
      COUNT(*) AS total,
      SUM(CASE WHEN (i.is_in_progress = 0 AND i.is_done = 0) THEN 1 ELSE 0 END) AS new_count,
      SUM(CASE WHEN ((i.is_in_progress = 1 OR i.is_done = 1) AND NOT (i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)) THEN 1 ELSE 0 END) AS in_progress_count,
      SUM(CASE WHEN (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1) THEN 1 ELSE 0 END) AS closed_count,
      SUM(
        CASE
          WHEN i.due_date IS NOT NULL
            AND date(i.due_date) < date('now', 'localtime')
            AND NOT (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)
          THEN 1 ELSE 0
        END
      ) AS overdue_count
    FROM issues i
    JOIN areas a ON a.id = i.area_id
    WHERE i.archived = 0
      AND (@weekId IS NULL OR i.week_id = @weekId)
    GROUP BY a.section
    ORDER BY total DESC, a.section ASC
  `).all(params);

  const byArea = db.prepare(`
    SELECT
      a.section AS section,
      a.name AS area,
      i.area_id AS area_id,
      COUNT(*) AS total,
      SUM(CASE WHEN (i.is_in_progress = 0 AND i.is_done = 0) THEN 1 ELSE 0 END) AS new_count,
      SUM(CASE WHEN ((i.is_in_progress = 1 OR i.is_done = 1) AND NOT (i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)) THEN 1 ELSE 0 END) AS in_progress_count,
      SUM(CASE WHEN (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1) THEN 1 ELSE 0 END) AS closed_count,
      SUM(
        CASE
          WHEN i.due_date IS NOT NULL
            AND date(i.due_date) < date('now', 'localtime')
            AND NOT (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)
          THEN 1 ELSE 0
        END
      ) AS overdue_count
    FROM issues i
    JOIN areas a ON a.id = i.area_id
    WHERE i.archived = 0
      AND (@weekId IS NULL OR i.week_id = @weekId)
    GROUP BY i.area_id
    ORDER BY total DESC, overdue_count DESC, a.sort_order ASC
    LIMIT 12
  `).all(params);

  const byDay = db.prepare(`
    SELECT
      i.day_of_week AS day_of_week,
      COUNT(*) AS total,
      SUM(CASE WHEN (i.is_in_progress = 0 AND i.is_done = 0) THEN 1 ELSE 0 END) AS new_count,
      SUM(CASE WHEN ((i.is_in_progress = 1 OR i.is_done = 1) AND NOT (i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1)) THEN 1 ELSE 0 END) AS in_progress_count,
      SUM(CASE WHEN (i.is_in_progress = 1 AND i.is_done = 1 AND i.is_verified = 1 AND i.is_effective = 1) THEN 1 ELSE 0 END) AS closed_count
    FROM issues i
    WHERE i.archived = 0
      AND (@weekId IS NULL OR i.week_id = @weekId)
    GROUP BY i.day_of_week
    ORDER BY i.day_of_week ASC
  `).all(params);

  return {
    scope: { weekId: weekId || null },
    kpi,
    bySection,
    byArea,
    byDay
  };
}

export function refreshBoardForWeek(weekId) {
  const cells = db.prepare(`
    SELECT * FROM board_cells WHERE week_id = ?
  `).all(weekId);

  for (const cell of cells) {
    refreshBoardCell(cell.week_id, cell.area_id, cell.day_of_week);
  }
}

export function refreshBoardCell(weekId, areaId, dayOfWeek) {
  const cell = db.prepare(`
    SELECT * FROM board_cells
    WHERE week_id = ? AND area_id = ? AND day_of_week = ?
  `).get(weekId, areaId, dayOfWeek);

  const issues = db.prepare(`
    SELECT * FROM issues
    WHERE week_id = ? AND area_id = ? AND day_of_week = ? AND archived = 0
  `).all(weekId, areaId, dayOfWeek);

  const computedStatus = computeCellStatus(issues, cell.manual_override_status);
  db.prepare(`
    UPDATE board_cells
    SET computed_status = ?
    WHERE id = ?
  `).run(computedStatus, cell.id);
}

function normalizeIssuePayload(input) {
  const checks = {
    is_in_progress: Boolean(input.is_in_progress),
    is_done: Boolean(input.is_done),
    is_verified: Boolean(input.is_verified),
    is_effective: Boolean(input.is_effective)
  };
  const isClosed = isIssueClosed(checks);

  return {
    ...input,
    source_issue_id: input.source_issue_id || null,
    is_in_progress: checks.is_in_progress ? 1 : 0,
    is_done: checks.is_done ? 1 : 0,
    is_verified: checks.is_verified ? 1 : 0,
    is_effective: checks.is_effective ? 1 : 0,
    status: isClosed ? "done" : checks.is_in_progress ? "in_progress" : "new",
    verification_status: checks.is_verified ? "verified" : "not_verified",
    effectiveness_status: checks.is_effective ? "works" : "unknown",
    priority: input.priority || "medium",
    problem_description: input.problem_description || null,
    action_required: input.action_required || null,
    owner: input.owner || null,
    due_date: input.due_date || null,
    notes: input.notes || null
  };
}

function carryOverOpenIssues(targetWeek) {
  // Latest earlier week that exists, not just the calendar week before:
  // if nobody opened the app for a while, the gap weeks were never created
  // and open issues would otherwise be lost.
  const previousWeek = db.prepare(`
    SELECT * FROM weeks
    WHERE week_start_date < ?
    ORDER BY week_start_date DESC
    LIMIT 1
  `).get(targetWeek.week_start_date);

  if (!previousWeek) {
    return;
  }

  const unresolvedIssues = db.prepare(`
    SELECT * FROM issues
    WHERE week_id = ? AND archived = 0
  `).all(previousWeek.id);

  const alreadyCarriedStmt = db.prepare(`
    SELECT id FROM issues WHERE week_id = ? AND source_issue_id = ?
  `);
  const insertCarryOverStmt = db.prepare(`
    INSERT INTO issues (
      week_id, source_issue_id, area_id, day_of_week, reported_at, reported_by, short_title,
      is_in_progress, is_done, is_verified, is_effective,
      problem_description, action_required, owner, due_date, status,
      verification_status, effectiveness_status, priority, notes, archived,
      created_at, updated_at
    )
    VALUES (
      @week_id, @source_issue_id, @area_id, @day_of_week, @reported_at, @reported_by, @short_title,
      @is_in_progress, @is_done, @is_verified, @is_effective,
      @problem_description, @action_required, @owner, @due_date, @status,
      @verification_status, @effectiveness_status, @priority, @notes, 0,
      datetime('now'), datetime('now')
    )
  `);

  const tx = db.transaction(() => {
    for (const issue of unresolvedIssues) {
      if (isIssueClosed(issue)) {
        continue;
      }

      if (alreadyCarriedStmt.get(targetWeek.id, issue.id)) {
        continue;
      }

      insertCarryOverStmt.run({
        ...issue,
        id: undefined,
        week_id: targetWeek.id,
        source_issue_id: issue.id
      });
    }
  });

  tx();
  refreshBoardForWeek(targetWeek.id);
}

// For carried-over copies: the week the problem was first reported in.
function buildOriginLookup() {
  const all = db.prepare(`
    SELECT issues.id, issues.source_issue_id, weeks.week_start_date, weeks.iso_week, weeks.year
    FROM issues
    JOIN weeks ON weeks.id = issues.week_id
  `).all();
  const byId = new Map(all.map((issue) => [issue.id, issue]));

  return (row) => {
    if (!row.source_issue_id) {
      return { origin_week_start: null, origin_iso_week: null, origin_year: null };
    }

    let root = byId.get(row.id) || row;
    const seen = new Set();
    while (root.source_issue_id && byId.has(root.source_issue_id) && !seen.has(root.id)) {
      seen.add(root.id);
      root = byId.get(root.source_issue_id);
    }

    return {
      origin_week_start: root.week_start_date,
      origin_iso_week: root.iso_week,
      origin_year: root.year
    };
  };
}

function enrichIssue(issue) {
  const normalized = {
    ...issue,
    is_in_progress: Boolean(issue.is_in_progress),
    is_done: Boolean(issue.is_done),
    is_verified: Boolean(issue.is_verified),
    is_effective: Boolean(issue.is_effective)
  };

  return {
    ...normalized,
    is_closed: isIssueClosed(normalized),
    workflow_state: getIssueWorkflowState(normalized),
    is_overdue: computeIssueOverdue(normalized)
  };
}
