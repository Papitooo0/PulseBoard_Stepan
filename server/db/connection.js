import Database from "better-sqlite3";
import path from "node:path";

const dbPath = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.join(process.cwd(), "server", "db", "pulse-board.sqlite");

export const db = new Database(dbPath);
db.pragma("foreign_keys = ON");
