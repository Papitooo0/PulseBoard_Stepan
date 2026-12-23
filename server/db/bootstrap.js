import { db } from "./connection.js";
import "./migrate.js";
import { ensureAreas, ensureSurroundingWeeks } from "../lib/repository.js";
import { isDemoMode } from "./resetDemo.js";
import { seedDemo } from "./seed.js";

export async function bootstrapDatabase() {
  // Demo data is only seeded automatically in demo mode (DEMO_MODE=1).
  // A fresh production database starts with an empty board.
  const hasIssues = db.prepare(`SELECT COUNT(*) AS count FROM issues`).get().count > 0;
  if (!hasIssues && isDemoMode()) {
    seedDemo();
    return;
  }

  ensureAreas();
  ensureSurroundingWeeks();
}
