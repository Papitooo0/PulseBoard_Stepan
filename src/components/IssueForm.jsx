import { useEffect, useMemo, useState } from "react";
import { DAYS, PRIORITY_LABELS, sectionLabel } from "../lib/constants";
import { toLocalDateInput, todayLocal } from "../lib/date";
import { StepPipeline } from "./StepPipeline";
import { TrashIcon } from "./Icons";

const defaultState = {
  id: null,
  week_id: "",
  area_id: "",
  day_of_week: 1,
  reported_at: "",
  reported_by: "",
  short_title: "",
  is_in_progress: false,
  is_done: false,
  is_verified: false,
  is_effective: false,
  problem_description: "",
  action_required: "",
  owner: "",
  due_date: "",
  priority: "medium",
  notes: ""
};

const FIELD_NAMES = {
  area_id: "Obszar",
  day_of_week: "Dzień",
  reported_at: "Data zgłoszenia",
  reported_by: "Zgłaszający",
  short_title: "Krótki tytuł",
  due_date: "Termin",
  priority: "Priorytet"
};

export function IssueForm({ areas, weekId, initialIssue, onSubmit, onDelete = null, onCancel }) {
  const [form, setForm] = useState(defaultState);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialIssue) {
      setForm({
        ...defaultState,
        ...initialIssue,
        area_id: initialIssue.area_id ?? "",
        week_id: initialIssue.week_id || weekId,
        reported_at: toLocalDateInput(initialIssue.reported_at) || todayLocal(),
        problem_description: initialIssue.problem_description || "",
        action_required: initialIssue.action_required || "",
        owner: initialIssue.owner || "",
        due_date: toLocalDateInput(initialIssue.due_date),
        priority: initialIssue.priority || "medium",
        notes: initialIssue.notes || ""
      });
      return;
    }

    setForm((current) => ({ ...current, week_id: weekId, reported_at: todayLocal() }));
  }, [initialIssue, weekId]);

  const areaGroups = useMemo(() => {
    const groups = [];
    for (const area of areas) {
      let group = groups.find((item) => item.section === area.section);
      if (!group) {
        group = { section: area.section, areas: [] };
        groups.push(group);
      }
      group.areas.push(area);
    }
    return groups;
  }, [areas]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function toggleStep(key) {
    setForm((current) => ({ ...current, [key]: !current[key] }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (!form.area_id || !form.short_title.trim() || !form.reported_by.trim()) {
      setError("Uzupełnij wymagane pola: obszar, zgłaszający i krótki tytuł.");
      setFieldErrors({});
      return;
    }

    setError("");
    setFieldErrors({});
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        week_id: Number(form.week_id),
        area_id: Number(form.area_id),
        day_of_week: Number(form.day_of_week),
        // Sent as a plain calendar date: converting local midnight to UTC
        // shifted the date back by one day on every save.
        reported_at: form.reported_at
      });
    } catch (err) {
      setFieldErrors(err?.details?.fieldErrors || {});
      setError(err.message || "Błąd zapisu.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    try {
      await onDelete();
    } catch (err) {
      setError(err.message || "Nie udało się usunąć problemu.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="space-y-4 px-5 pb-5 pt-1 sm:px-6">
        <div className="grid gap-x-3 gap-y-4 sm:grid-cols-3">
          <Field label="Obszar" required>
            <select name="area_id" data-testid="issue-field-area_id" value={form.area_id} onChange={handleChange} className="field">
              <option value="">Wybierz obszar</option>
              {areaGroups.map((group) => (
                <optgroup key={group.section} label={sectionLabel(group.section)}>
                  {group.areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Dzień" required>
            <select name="day_of_week" data-testid="issue-field-day_of_week" value={form.day_of_week} onChange={handleChange} className="field">
              {DAYS.map((day) => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Data zgłoszenia" required>
            <input type="date" name="reported_at" data-testid="issue-field-reported_at" value={form.reported_at} onChange={handleChange} className="field tabular" />
          </Field>

          <Field label="Zgłaszający (inicjały)" required>
            <input name="reported_by" data-testid="issue-field-reported_by" value={form.reported_by} onChange={handleChange} placeholder="np. MK" maxLength={20} className="field" />
          </Field>
          <Field label="Odpowiedzialny">
            <input name="owner" data-testid="issue-field-owner" value={form.owner} onChange={handleChange} placeholder="Imię i nazwisko" className="field" />
          </Field>
          <Field label="Termin">
            <input type="date" name="due_date" data-testid="issue-field-due_date" value={form.due_date} onChange={handleChange} className="field tabular" />
          </Field>

          <Field label="Priorytet">
            <select name="priority" data-testid="issue-field-priority" value={form.priority} onChange={handleChange} className="field">
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Krótki tytuł" required hint="widoczny na tablicy">
          <input
            name="short_title"
            data-testid="issue-field-short_title"
            value={form.short_title}
            onChange={handleChange}
            placeholder="np. Wyciek oleju przy prasie P-3"
            maxLength={120}
            className="field font-semibold"
          />
        </Field>

        <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
          <Field label="Opis problemu">
            <textarea name="problem_description" data-testid="issue-field-problem_description" value={form.problem_description} onChange={handleChange} rows={3} className="field" />
          </Field>
          <Field label="Co należy wykonać">
            <textarea name="action_required" data-testid="issue-field-action_required" value={form.action_required} onChange={handleChange} rows={3} className="field" />
          </Field>
        </div>

        <Field label="Notatki">
          <textarea name="notes" data-testid="issue-field-notes" value={form.notes} onChange={handleChange} rows={2} className="field" />
        </Field>

        <div>
          <p className="label mb-1.5">Etapy realizacji</p>
          <StepPipeline values={form} onToggle={toggleStep} />
        </div>

        {error ? <p className="message-error">{error}</p> : null}
        {Object.keys(fieldErrors).length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-5 text-[15px] text-[#8c0f14]">
            {Object.entries(fieldErrors).flatMap(([key, messages]) =>
              (messages || []).map((message, index) => (
                <li key={`${key}-${index}`}>
                  <span className="font-semibold">{FIELD_NAMES[key] || key}</span>: {message}
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4 sm:px-6">
        {onDelete ? (
          <button type="button" data-testid="issue-delete" onClick={handleDelete} className="btn btn-danger">
            <TrashIcon className="h-4 w-4" />
            Usuń
          </button>
        ) : null}
        <div className="ml-auto flex gap-2">
          <button type="button" data-testid="issue-cancel" onClick={onCancel} className="btn">
            Anuluj
          </button>
          <button type="submit" data-testid="issue-submit" disabled={saving} className="btn btn-primary">
            {saving ? "Zapisywanie…" : "Zapisz problem"}
          </button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, children, required = false, hint = null }) {
  return (
    <label className="block min-w-0">
      <span className="label mb-1.5 block">
        {label}
        {required ? <span className="text-state-new"> *</span> : null}
        {hint ? <span className="font-normal"> ({hint})</span> : null}
      </span>
      {children}
    </label>
  );
}
