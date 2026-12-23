import path from "node:path";
import { fileURLToPath } from "node:url";
import { runMigrations } from "./migrate.js";
import { seedDemo } from "./seed.js";

export function resetDemo() {
  runMigrations({ silent: true });
  seedDemo();
}

export function isDemoMode() {
  return process.env.DEMO_MODE === "1";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  resetDemo();
}
