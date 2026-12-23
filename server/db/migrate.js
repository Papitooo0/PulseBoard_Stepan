import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./connection.js";

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "schema.sql");

// Idempotent: safe to call any number of times (e.g. on every demo reset).
export function runMigrations({ silent = false } = {}) {
  const schema = fs.readFileSync(schemaPath, "utf8");
  db.exec(schema);
  ensureIssueColumns();
  ensureWeekColumns();
  dedupeAreas();
  ensureDeduplicationIndex();

  if (!silent) {
    console.log("Database migrated");
  }
}

// Runs once per process on first import, because repository.js prepares
// statements at load time and needs the tables to exist already.
runMigrations();

function ensureIssueColumns() {
  const issueColumns = db.prepare(`PRAGMA table_info(issues)`).all();
  const hasSourceIssueId = issueColumns.some((column) => column.name === "source_issue_id");
  const requiredBooleanColumns = [
    "is_in_progress",
    "is_done",
    "is_verified",
    "is_effective"
  ];

  if (!hasSourceIssueId) {
    db.exec(`ALTER TABLE issues ADD COLUMN source_issue_id INTEGER REFERENCES issues(id)`);
  }

  for (const column of requiredBooleanColumns) {
    if (!issueColumns.some((item) => item.name === column)) {
      db.exec(`ALTER TABLE issues ADD COLUMN ${column} INTEGER DEFAULT 0`);
    }
  }

  db.exec(`CREATE INDEX IF NOT EXISTS idx_issues_source_issue_id ON issues (source_issue_id)`);
}

function ensureWeekColumns() {
  const weekColumns = db.prepare(`PRAGMA table_info(weeks)`).all();
  if (!weekColumns.some((column) => column.name === "carried_over")) {
    db.exec(`ALTER TABLE weeks ADD COLUMN carried_over INTEGER DEFAULT 0`);
    // Weeks that already existed were processed when they were created.
    db.exec(`UPDATE weeks SET carried_over = 1`);
  }
}

// Merges duplicate (section, name) areas into the oldest row instead of
// wiping the whole database, then enforces uniqueness.
function dedupeAreas() {
  const tx = db.transaction(() => {
    const groups = db.prepare(`
      SELECT section, name, MIN(id) AS keep_id
      FROM areas
      GROUP BY section, name
      HAVING COUNT(*) > 1
    `).all();

    for (const group of groups) {
      const duplicates = db
        .prepare(`SELECT id FROM areas WHERE section = ? AND name = ? AND id <> ?`)
        .all(group.section, group.name, group.keep_id);

      for (const { id } of duplicates) {
        db.prepare(`UPDATE issues SET area_id = ? WHERE area_id = ?`).run(group.keep_id, id);
        db.prepare(`DELETE FROM board_cells WHERE area_id = ?`).run(id);
        db.prepare(`DELETE FROM areas WHERE id = ?`).run(id);
      }
    }

    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_areas_section_name ON areas (section, name)`);
  });

  tx();
}

function ensureDeduplicationIndex() {
  const tx = db.transaction(() => {
    // If duplicates exist, keep the oldest row and archive the rest
    // to allow creating a UNIQUE partial index.
    const duplicates = db.prepare(`
      SELECT week_id, area_id, day_of_week, short_title, reported_at, COUNT(*) AS count
      FROM issues
      WHERE archived = 0
      GROUP BY week_id, area_id, day_of_week, short_title, reported_at
      HAVING COUNT(*) > 1
    `).all();

    if (duplicates.length > 0) {
      const findDupes = db.prepare(`
        SELECT id
        FROM issues
        WHERE archived = 0
          AND week_id = ?
          AND area_id = ?
          AND day_of_week = ?
          AND short_title = ?
          AND reported_at = ?
        ORDER BY id ASC
      `);

      const archiveStmt = db.prepare(`
        UPDATE issues
        SET archived = 1, updated_at = datetime('now')
        WHERE id = ?
      `);

      for (const dup of duplicates) {
        const rows = findDupes.all(dup.week_id, dup.area_id, dup.day_of_week, dup.short_title, dup.reported_at);
        for (const row of rows.slice(1)) {
          archiveStmt.run(row.id);
        }
      }
    }

    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_issues_dedupe_active
      ON issues (week_id, area_id, day_of_week, short_title, reported_at)
      WHERE archived = 0
    `);
  });

  tx();
}
