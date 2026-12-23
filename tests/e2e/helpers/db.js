import path from "node:path";
import Database from "better-sqlite3";

export function openDb() {
  const dbPath = process.env.DB_PATH
    ? path.resolve(process.cwd(), process.env.DB_PATH)
    : path.join(process.cwd(), "server", "db", "pulse-board.sqlite");
  const db = new Database(dbPath);
  db.pragma("foreign_keys = ON");
  return db;
}

export function findIssuesByTitle(db, title) {
  return db
    .prepare(
      `
      SELECT *
      FROM issues
      WHERE archived = 0
        AND short_title = ?
      ORDER BY id DESC
    `
    )
    .all(title);
}

