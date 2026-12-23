import path from "node:path";
import Database from "better-sqlite3";

const db = new Database(path.join(process.cwd(), "server", "db", "pulse-board.sqlite"));
const rows = db
  .prepare("select id, short_title, reported_by, owner, created_at from issues where short_title like 'E2E:%' order by id desc limit 10")
  .all();
console.log(rows);
db.close();

