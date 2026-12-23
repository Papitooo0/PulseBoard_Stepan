PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS areas (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  section TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS weeks (
  id INTEGER PRIMARY KEY,
  week_start_date TEXT NOT NULL UNIQUE,
  iso_week INTEGER NOT NULL,
  year INTEGER NOT NULL,
  carried_over INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS board_cells (
  id INTEGER PRIMARY KEY,
  week_id INTEGER NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
  area_id INTEGER NOT NULL REFERENCES areas(id),
  day_of_week INTEGER NOT NULL,
  computed_status TEXT,
  manual_override_status TEXT,
  notes TEXT,
  UNIQUE(week_id, area_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS issues (
  id INTEGER PRIMARY KEY,
  week_id INTEGER NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
  source_issue_id INTEGER REFERENCES issues(id),
  area_id INTEGER NOT NULL REFERENCES areas(id),
  day_of_week INTEGER NOT NULL,
  reported_at TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  short_title TEXT NOT NULL,
  is_in_progress INTEGER DEFAULT 0,
  is_done INTEGER DEFAULT 0,
  is_verified INTEGER DEFAULT 0,
  is_effective INTEGER DEFAULT 0,
  problem_description TEXT,
  action_required TEXT,
  owner TEXT,
  due_date TEXT,
  status TEXT DEFAULT 'new',
  verification_status TEXT DEFAULT 'not_verified',
  effectiveness_status TEXT DEFAULT 'unknown',
  priority TEXT DEFAULT 'medium',
  notes TEXT,
  archived INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_issues_week_area_day ON issues (week_id, area_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_issues_search ON issues (short_title, problem_description, owner, reported_by);
-- Prevent accidental double-submit duplicates (active rows only).
-- (Created by migrate.js too, with a cleanup step if needed.)
CREATE UNIQUE INDEX IF NOT EXISTS idx_issues_dedupe_active
  ON issues (week_id, area_id, day_of_week, short_title, reported_at)
  WHERE archived = 0;

-- Topics for the morning meeting ("Tematy"): anything someone wants to raise,
-- e.g. a safety concern. After the meeting a topic is marked as discussed or
-- moved to the board as an issue (issue_id).
CREATE TABLE IF NOT EXISTS topics (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  section TEXT NOT NULL,
  description TEXT,
  reported_by TEXT NOT NULL,
  urgent INTEGER DEFAULT 0,
  status TEXT DEFAULT 'open',
  resolution TEXT,
  issue_id INTEGER REFERENCES issues(id),
  archived INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  discussed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_topics_status ON topics (archived, status);
