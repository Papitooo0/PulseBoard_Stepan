import express from "express";
import {
  createIssue,
  deleteIssue,
  ensureAreas,
  ensureNextWeek,
  ensureSurroundingWeeks,
  getAreas,
  getBoardStatus,
  getBoardWeek,
  getCurrentWeek,
  getStats,
  getIssue,
  getIssues,
  getSectionWeekIssues,
  getWeek,
  getWeeks,
  setCellOverride,
  updateIssue
} from "../lib/repository.js";
import { overrideSchema, issueSchema, topicSchema, topicUpdateSchema } from "../lib/validation.js";
import { createTopic, deleteTopic, getSections, getTopic, getTopics, updateTopic } from "../lib/topics.js";
import { db } from "../db/connection.js";
import { isDemoMode, resetDemo } from "../db/resetDemo.js";

export function createRouter() {
  ensureAreas();
  ensureSurroundingWeeks();

  const router = express.Router();

  router.get("/health", (_req, res) => {
    try {
      db.prepare("SELECT 1 AS ok").get();
      res.json({ ok: true, db: "ok", demoMode: isDemoMode(), timestamp: new Date().toISOString() });
    } catch (error) {
      res.status(500).json({
        ok: false,
        db: "error",
        error: "Database healthcheck failed",
        message: error?.message || String(error),
        timestamp: new Date().toISOString()
      });
    }
  });

  router.get("/areas", (_req, res) => {
    res.json(getAreas());
  });

  router.get("/weeks", (_req, res) => {
    const weeks = getWeeks();
    const current = getCurrentWeek();
    res.json({ weeks, currentWeekId: current.id });
  });

  router.post("/weeks/ensure-next", (_req, res) => {
    const week = ensureNextWeek();
    res.json({ weeks: getWeeks(), weekId: week.id });
  });

  router.get("/weeks/:id", (req, res) => {
    const week = getWeek(Number(req.params.id));
    if (!week) {
      return res.status(404).json({ error: "Week not found" });
    }

    return res.json(week);
  });

  router.get("/board/current", (_req, res) => {
    const current = getCurrentWeek();
    res.json(getBoardWeek(current.id));
  });

  router.get("/board/:weekId", (req, res) => {
    const weekId = Number(req.params.weekId);
    const week = getWeek(weekId);
    if (!week) {
      return res.status(404).json({ error: "Week not found" });
    }

    return res.json(getBoardWeek(weekId));
  });

  router.get("/board/:weekId/status", (req, res) => {
    const weekId = Number(req.params.weekId);
    const week = getWeek(weekId);
    if (!week) {
      return res.status(404).json({ error: "Week not found" });
    }

    const payload = getBoardStatus(weekId);
    return res.json(payload);
  });

  router.get("/stats", (req, res) => {
    const weekId = req.query.week_id ? Number(req.query.week_id) : null;
    res.json(getStats({ weekId }));
  });

  router.get("/issues", (req, res) => {
    const filters = {
      week_id: req.query.week_id ? Number(req.query.week_id) : null,
      section: req.query.section || null,
      area_id: req.query.area_id ? Number(req.query.area_id) : null,
      day_of_week: req.query.day_of_week ? Number(req.query.day_of_week) : null,
      status: req.query.status || null,
      owner: req.query.owner || null,
      due_state: req.query.due_state || null,
      search: req.query.search || null,
      active_only: req.query.active_only === "1",
      latest_only: req.query.latest_only === "1"
    };

    res.json(getIssues(filters));
  });

  router.get("/sections/:sectionName/issues", (req, res) => {
    const weekId = Number(req.query.week_id);
    if (!weekId) {
      return res.status(400).json({ error: "week_id is required" });
    }

    res.json(getSectionWeekIssues(weekId, req.params.sectionName));
  });

  // week_id / area_id must point at existing rows (otherwise SQLite throws a FK error -> 500).
  const areaExists = db.prepare("SELECT 1 FROM areas WHERE id = ?");
  function referenceError(data) {
    const fieldErrors = {};
    if (!getWeek(data.week_id)) fieldErrors.week_id = ["Week not found"];
    if (!areaExists.get(data.area_id)) fieldErrors.area_id = ["Area not found"];
    return Object.keys(fieldErrors).length ? { error: "Validation error", details: { fieldErrors } } : null;
  }

  router.post("/issues", (req, res) => {
    const parsed = issueSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Validation error", details: parsed.error.flatten() });
    }
    const refError = referenceError(parsed.data);
    if (refError) {
      return res.status(400).json(refError);
    }

    const issue = createIssue(parsed.data);
    return res.status(201).json(issue);
  });

  router.put("/issues/:id", (req, res) => {
    const existing = getIssue(Number(req.params.id));
    if (!existing) {
      return res.status(404).json({ error: "Issue not found" });
    }

    const parsed = issueSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Validation error", details: parsed.error.flatten() });
    }
    const refError = referenceError(parsed.data);
    if (refError) {
      return res.status(400).json(refError);
    }

    return res.json(updateIssue(existing.id, parsed.data));
  });

  router.delete("/issues/:id", (req, res) => {
    const result = deleteIssue(Number(req.params.id));
    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    return res.json({ ok: true, ...result });
  });

  router.patch("/board/cells/:id/override", (req, res) => {
    const parsed = overrideSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Validation error", details: parsed.error.flatten() });
    }

    const cell = setCellOverride(Number(req.params.id), parsed.data.manual_override_status);
    if (!cell) {
      return res.status(404).json({ error: "Cell not found" });
    }

    return res.json(cell);
  });

  router.get("/topics", (req, res) => {
    const status = ["open", "discussed"].includes(req.query.status) ? req.query.status : null;
    res.json(getTopics({ status }));
  });

  router.post("/topics", (req, res) => {
    const parsed = topicSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Validation error", details: parsed.error.flatten() });
    }
    if (!getSections().includes(parsed.data.section)) {
      return res.status(400).json({ error: "Validation error", details: { fieldErrors: { section: ["Unknown section"] } } });
    }
    return res.status(201).json(createTopic(parsed.data));
  });

  router.patch("/topics/:id", (req, res) => {
    const parsed = topicUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Validation error", details: parsed.error.flatten() });
    }
    if (parsed.data.section && !getSections().includes(parsed.data.section)) {
      return res.status(400).json({ error: "Validation error", details: { fieldErrors: { section: ["Unknown section"] } } });
    }
    if (parsed.data.issue_id && !getIssue(parsed.data.issue_id)) {
      return res.status(400).json({ error: "Validation error", details: { fieldErrors: { issue_id: ["Issue not found"] } } });
    }
    const topic = updateTopic(Number(req.params.id), parsed.data);
    if (!topic) {
      return res.status(404).json({ error: "Topic not found" });
    }
    return res.json(topic);
  });

  router.delete("/topics/:id", (req, res) => {
    if (!getTopic(Number(req.params.id))) {
      return res.status(404).json({ error: "Topic not found" });
    }
    deleteTopic(Number(req.params.id));
    return res.json({ ok: true });
  });

  router.post("/demo/reset", (_req, res, next) => {
    // Wipes all data, so it is only available in demo mode (DEMO_MODE=1).
    if (!isDemoMode()) {
      return res.status(403).json({ error: "Demo reset is disabled" });
    }

    try {
      resetDemo();
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
