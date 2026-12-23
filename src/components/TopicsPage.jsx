import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { api } from "../lib/api";
import { sectionLabel } from "../lib/constants";
import { todayWeekday } from "../lib/date";
import { IssueModal } from "./IssueModal";
import { PencilIcon, TrashIcon } from "./Icons";

// "Tematy na spotkanie": anyone adds a topic during the day, the meeting
// leader goes through the list at 8:00 and either marks it as discussed
// (with an optional note) or moves it to the board as an issue.

const emptyDraft = { title: "", section: "", description: "", reported_by: "", urgent: false };

// Buttons on the grey topic tile need a darker fill than the default one.
const TILE_BUTTON = "btn bg-control-hover hover:bg-line";

function formatDateTime(value) {
  if (!value) return "";
  // SQLite datetime('now') is UTC without a zone marker.
  const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TopicsPage({ areas, weekId, onIssuesChanged, onTopicsChanged }) {
  const [topics, setTopics] = useState([]);
  const [filter, setFilter] = useState("open");
  const [error, setError] = useState("");
  const [toBoard, setToBoard] = useState(null);

  const sections = useMemo(() => [...new Set(areas.map((area) => area.section))], [areas]);

  async function load() {
    try {
      const payload = await api.getTopics();
      setTopics(payload);
      onTopicsChanged?.(payload.filter((topic) => topic.status === "open").length);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function run(action) {
    setError("");
    try {
      await action();
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  const openTopics = topics.filter((topic) => topic.status === "open");
  const discussedTopics = topics.filter((topic) => topic.status === "discussed");
  const visible = filter === "open" ? openTopics : discussedTopics;

  // Topics are grouped by section, in board order.
  const groups = sections
    .map((section) => ({ section, items: visible.filter((topic) => topic.section === section) }))
    .filter((group) => group.items.length > 0);

  function openToBoard(topic) {
    const sectionAreas = areas.filter((area) => area.section === topic.section);
    setToBoard({
      topic,
      issue: {
        week_id: weekId,
        day_of_week: todayWeekday(),
        area_id: sectionAreas.length === 1 ? sectionAreas[0].id : "",
        short_title: topic.title.slice(0, 120),
        problem_description: topic.description || "",
        reported_by: topic.reported_by
      }
    });
  }

  async function submitToBoard(payload) {
    const issue = await api.createIssue(payload);
    await api.updateTopic(toBoard.topic.id, { status: "discussed", issue_id: issue.id, resolution: "Przeniesione na tablicę." });
    setToBoard(null);
    await load();
    await onIssuesChanged?.();
  }

  return (
    <>
      <div className="page-bar">
        <h1 className="page-title">Tematy na spotkanie</h1>
        <div className="segments w-full sm:w-auto lg:ml-auto" role="tablist" aria-label="Filtr tematów">
          {[
            { key: "open", label: `Do omówienia (${openTopics.length})` },
            { key: "discussed", label: `Omówione (${discussedTopics.length})` }
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              data-testid={`topics-filter-${item.key}`}
              onClick={() => setFilter(item.key)}
              className={clsx("segment tabular", filter === item.key && "segment-on")}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="message-error mb-3">{error}</p> : null}

      <div className="grid items-start gap-x-7 gap-y-6 lg:grid-cols-[320px_minmax(0,1fr)] min-[1501px]:grid-cols-[390px_minmax(0,1fr)]">
        <section>
          <h2 className="section-title mb-3">Dodaj temat</h2>
          <TopicForm sections={sections} submitLabel="Dodaj temat" onSubmit={(draft) => run(() => api.createTopic(draft))} />
        </section>

        <section className="min-w-0 space-y-3 md:space-y-[2px]" data-testid="topics-list">
          {groups.length === 0 ? (
            <p className="message-empty">{filter === "open" ? "Nie ma tematów do omówienia." : "Nie ma jeszcze omówionych tematów."}</p>
          ) : null}

          {groups.map((group) => (
            <div
              key={group.section}
              className="grid gap-[2px] md:grid-cols-[124px_minmax(0,1fr)] min-[1501px]:grid-cols-[152px_minmax(0,1fr)]"
              data-testid="topics-group"
            >
              <h2 className="board-section py-2 md:py-0">{sectionLabel(group.section)}</h2>
              <div className="min-w-0 space-y-[2px]">
                {group.items.map((topic) => (
                  <TopicRow
                    key={topic.id}
                    topic={topic}
                    sections={sections}
                    onSave={(patch) => run(() => api.updateTopic(topic.id, patch))}
                    onDiscussed={(resolution) => run(() => api.updateTopic(topic.id, { status: "discussed", resolution }))}
                    onReopen={() => run(() => api.updateTopic(topic.id, { status: "open" }))}
                    onToBoard={() => openToBoard(topic)}
                    onDelete={() => {
                      if (window.confirm("Usunąć ten temat?")) {
                        run(() => api.deleteTopic(topic.id));
                      }
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>

      <IssueModal
        open={Boolean(toBoard)}
        title="Przenieś temat na tablicę"
        areas={areas}
        weekId={weekId}
        initialIssue={toBoard?.issue}
        onSubmit={submitToBoard}
        onClose={() => setToBoard(null)}
      />
    </>
  );
}

function TopicForm({ sections, initial = emptyDraft, submitLabel, onSubmit, onCancel = null }) {
  const [draft, setDraft] = useState({ ...emptyDraft, ...initial, description: initial.description || "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function change(event) {
    const { name, value, type, checked } = event.target;
    setDraft((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (!draft.title.trim() || !draft.section || !draft.reported_by.trim()) {
      setError("Uzupełnij temat, sekcję i inicjały.");
      return;
    }
    setError("");
    setSaving(true);
    const done = await onSubmit({
      title: draft.title.trim(),
      section: draft.section,
      description: draft.description.trim(),
      reported_by: draft.reported_by.trim(),
      urgent: draft.urgent
    });
    setSaving(false);
    if (done !== false && !onCancel) {
      setDraft((current) => ({ ...emptyDraft, section: current.section, reported_by: current.reported_by }));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-testid={onCancel ? "topic-edit-form" : "topic-add-form"}>
      <label className="block">
        <span className="label mb-1.5 block">
          Temat <span className="text-state-new">*</span>
        </span>
        <input
          name="title"
          value={draft.title}
          onChange={change}
          maxLength={160}
          placeholder="np. Śliska posadzka przy rampie 3"
          className="field"
          data-testid="topic-field-title"
        />
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
        <label className="block min-w-0">
          <span className="label mb-1.5 block">
            Sekcja <span className="text-state-new">*</span>
          </span>
          <select name="section" value={draft.section} onChange={change} className="field" data-testid="topic-field-section">
            <option value="">Wybierz</option>
            {sections.map((section) => (
              <option key={section} value={section}>
                {sectionLabel(section)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label mb-1.5 block">
            Inicjały <span className="text-state-new">*</span>
          </span>
          <input
            name="reported_by"
            value={draft.reported_by}
            onChange={change}
            maxLength={20}
            placeholder="np. MK"
            className="field"
            data-testid="topic-field-reported_by"
          />
        </label>
      </div>
      <label className="block">
        <span className="label mb-1.5 block">Opis (opcjonalnie)</span>
        <textarea name="description" value={draft.description} onChange={change} rows={3} className="field" data-testid="topic-field-description" />
      </label>
      <label className="flex items-center gap-2.5 text-base text-ink">
        <input
          type="checkbox"
          name="urgent"
          checked={draft.urgent}
          onChange={change}
          className="h-[18px] w-[18px] shrink-0 accent-[#4338ca]"
          data-testid="topic-field-urgent"
        />
        Pilne, omówić w pierwszej kolejności
      </label>
      {error ? <p className="message-error">{error}</p> : null}
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <button type="button" onClick={onCancel} className={TILE_BUTTON}>
            Anuluj
          </button>
        ) : null}
        <button type="submit" disabled={saving} className={clsx("btn btn-primary", !onCancel && "w-full")} data-testid="topic-submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function TopicRow({ topic, sections, onSave, onDiscussed, onReopen, onToBoard, onDelete }) {
  const [mode, setMode] = useState("view");
  const [resolution, setResolution] = useState("");

  if (mode === "edit") {
    return (
      <div className="rounded-[2px] bg-tile p-4">
        <TopicForm
          sections={sections}
          initial={topic}
          submitLabel="Zapisz"
          onCancel={() => setMode("view")}
          onSubmit={async (draft) => {
            const done = await onSave(draft);
            if (done) setMode("view");
            return done;
          }}
        />
      </div>
    );
  }

  const isOpen = topic.status === "open";

  return (
    <article data-testid={`topic-${topic.id}`} className="rounded-[2px] bg-tile px-4 py-3">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:gap-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {topic.urgent && isOpen ? (
              <span className="rounded-[2px] bg-state-new px-2 py-1 font-tight text-[15px] font-semibold leading-none text-white">Pilne</span>
            ) : null}
            <h3 className="text-lg font-semibold leading-snug text-ink">{topic.title}</h3>
          </div>
          {topic.description ? <p className="mt-0.5 max-w-[75ch] whitespace-pre-wrap text-base leading-snug text-ink">{topic.description}</p> : null}
          {!isOpen && topic.issue_id ? (
            <p className="tabular mt-1 text-base font-medium text-ink">
              {`Na tablicy${topic.issue_iso_week ? `, tydzień ${topic.issue_iso_week}/${topic.issue_year}` : ""}`}
            </p>
          ) : null}
          {!isOpen && topic.resolution && topic.resolution !== "Przeniesione na tablicę." ? (
            <p className="mt-1 max-w-[75ch] text-base leading-snug text-ink">
              <span className="font-semibold">Ustalenia:</span> {topic.resolution}
            </p>
          ) : null}
          <p className="tabular mt-1.5 text-sm text-soft">
            {`Zgłasza ${topic.reported_by}, ${formatDateTime(topic.created_at)}.`}
            {!isOpen && topic.discussed_at ? ` Omówione ${formatDateTime(topic.discussed_at)}.` : ""}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isOpen ? (
            <>
              <button type="button" onClick={() => setMode("discuss")} className={TILE_BUTTON} data-testid="topic-discussed">
                Omówione
              </button>
              <button type="button" onClick={onToBoard} className={TILE_BUTTON} data-testid="topic-to-board">
                Na tablicę
              </button>
            </>
          ) : (
            <button type="button" onClick={onReopen} className={TILE_BUTTON} data-testid="topic-reopen">
              Przywróć
            </button>
          )}
          <div className="flex">
            {isOpen ? (
              <button type="button" onClick={() => setMode("edit")} aria-label={`Edytuj temat: ${topic.title}`} title="Edytuj" className="icon-btn">
                <PencilIcon className="h-[18px] w-[18px]" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Usuń temat: ${topic.title}`}
              title="Usuń"
              className="icon-btn hover:!text-state-new"
            >
              <TrashIcon className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </div>

      {mode === "discuss" ? (
        <div className="mt-3 border-t border-line pt-3">
          <label className="block">
            <span className="label mb-1.5 block">Ustalenia (opcjonalnie)</span>
            <textarea
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
              rows={2}
              placeholder="np. BHP oznakuje strefę do piątku"
              className="field"
              data-testid="topic-resolution"
            />
          </label>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setMode("view")} className={TILE_BUTTON}>
              Anuluj
            </button>
            <button
              type="button"
              onClick={async () => {
                const done = await onDiscussed(resolution.trim());
                if (done) setMode("view");
              }}
              className="btn btn-primary"
              data-testid="topic-confirm-discussed"
            >
              Zapisz jako omówione
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
