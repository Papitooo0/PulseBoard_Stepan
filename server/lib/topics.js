import { db } from "../db/connection.js";

// "Tematy na spotkanie": things people want to raise at the 8:00 meeting.
// Lifecycle: open -> discussed (optionally with a resolution note and/or a
// link to the board issue it was turned into). Deleting is a soft delete.

const SELECT = `
  SELECT topics.*, weeks.iso_week AS issue_iso_week, weeks.year AS issue_year
  FROM topics
  LEFT JOIN issues ON issues.id = topics.issue_id
  LEFT JOIN weeks ON weeks.id = issues.week_id
`;

function toTopic(row) {
  return row ? { ...row, urgent: Boolean(row.urgent) } : null;
}

export function getSections() {
  return db
    .prepare(`SELECT section FROM areas WHERE is_active = 1 GROUP BY section ORDER BY MIN(sort_order)`)
    .all()
    .map((row) => row.section);
}

export function getTopic(id) {
  return toTopic(db.prepare(`${SELECT} WHERE topics.id = ? AND topics.archived = 0`).get(id));
}

export function getTopics({ status = null } = {}) {
  const rows = db
    .prepare(
      `${SELECT}
       WHERE topics.archived = 0 AND (@status IS NULL OR topics.status = @status)
       ORDER BY
         CASE WHEN topics.status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN topics.status = 'open' THEN -topics.urgent ELSE 0 END,
         CASE WHEN topics.status = 'open' THEN topics.created_at END ASC,
         topics.discussed_at DESC,
         topics.id DESC`
    )
    .all({ status });
  return rows.map(toTopic);
}

export function createTopic(input) {
  const result = db
    .prepare(
      `INSERT INTO topics (title, section, description, reported_by, urgent, status, created_at)
       VALUES (@title, @section, @description, @reported_by, @urgent, 'open', datetime('now'))`
    )
    .run({
      title: input.title,
      section: input.section,
      description: input.description || null,
      reported_by: input.reported_by,
      urgent: input.urgent ? 1 : 0
    });
  return getTopic(result.lastInsertRowid);
}

// Partial update: only the fields present in `patch` change.
export function updateTopic(id, patch) {
  const existing = getTopic(id);
  if (!existing) {
    return null;
  }

  const next = { ...existing, ...patch };
  let discussedAt = existing.discussed_at;
  if (patch.status === "discussed" && existing.status !== "discussed") {
    discussedAt = new Date().toISOString();
  }
  if (patch.status === "open") {
    discussedAt = null;
  }

  db.prepare(
    `UPDATE topics
     SET title = @title, section = @section, description = @description, reported_by = @reported_by,
         urgent = @urgent, status = @status, resolution = @resolution, issue_id = @issue_id,
         discussed_at = @discussed_at
     WHERE id = @id`
  ).run({
    id,
    title: next.title,
    section: next.section,
    description: next.description || null,
    reported_by: next.reported_by,
    urgent: next.urgent ? 1 : 0,
    status: next.status,
    resolution: next.status === "open" ? null : next.resolution || null,
    issue_id: next.issue_id || null,
    discussed_at: discussedAt
  });

  return getTopic(id);
}

export function deleteTopic(id) {
  const result = db.prepare(`UPDATE topics SET archived = 1 WHERE id = ? AND archived = 0`).run(id);
  return result.changes > 0;
}
