import { z } from "zod";

export const issueSchema = z.object({
  week_id: z.coerce.number().int().positive(),
  area_id: z.coerce.number().int().positive(),
  day_of_week: z.coerce.number().int().min(1).max(7),
  reported_at: z.string().min(1).refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date"),
  reported_by: z.string().trim().min(1).max(20),
  short_title: z.string().trim().min(1).max(120),
  is_in_progress: z.coerce.boolean().default(false),
  is_done: z.coerce.boolean().default(false),
  is_verified: z.coerce.boolean().default(false),
  is_effective: z.coerce.boolean().default(false),
  problem_description: z.string().trim().max(2000).optional().or(z.literal("")),
  action_required: z.string().trim().max(2000).optional().or(z.literal("")),
  owner: z.string().trim().max(120).optional().or(z.literal("")),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high"]).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal(""))
});

const topicFields = {
  title: z.string().trim().min(1).max(160),
  section: z.string().trim().min(1).max(60),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  reported_by: z.string().trim().min(1).max(20),
  urgent: z.coerce.boolean().default(false)
};

export const topicSchema = z.object(topicFields);

export const topicUpdateSchema = z
  .object({
    ...topicFields,
    urgent: z.coerce.boolean(),
    status: z.enum(["open", "discussed"]),
    resolution: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
    issue_id: z.coerce.number().int().positive().nullable()
  })
  .partial();

export const overrideSchema = z.object({
  manual_override_status: z.enum(["green", "yellow", "red"]).nullable()
});
