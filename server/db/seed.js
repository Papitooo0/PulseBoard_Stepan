import path from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, addWeeks, formatISO, parseISO } from "date-fns";
import { db } from "./connection.js";
import { normalizeName } from "./data.js";
import "./migrate.js";
import { ensureAreas, ensureSurroundingWeeks, getAreas, refreshBoardForWeek } from "../lib/repository.js";
import { getWeekMeta } from "../lib/date.js";

function wipeDemo() {
  db.exec(`
    DELETE FROM topics;
    DELETE FROM issues;
    DELETE FROM board_cells;
    DELETE FROM weeks;
    DELETE FROM areas;
  `);
}

function areaIdByName(name, areas) {
  return areas.find((area) => normalizeName(area.name) === normalizeName(name)).id;
}

function makeIssue(base, offsetDays, patch = {}) {
  const reportedAt = addDays(parseISO(base.week_start_date), offsetDays);
  return {
    week_id: base.id,
    reported_at: formatISO(reportedAt),
    ...patch
  };
}

function insertIssue(issue) {
  db.prepare(`
    INSERT INTO issues (
      week_id, area_id, day_of_week, reported_at, reported_by, short_title,
      is_in_progress, is_done, is_verified, is_effective,
      problem_description, action_required, owner, due_date, status,
      verification_status, effectiveness_status, priority, notes, archived,
      created_at, updated_at
    ) VALUES (
      @week_id, @area_id, @day_of_week, @reported_at, @reported_by, @short_title,
      @is_in_progress, @is_done, @is_verified, @is_effective,
      @problem_description, @action_required, @owner, @due_date, @status,
      @verification_status, @effectiveness_status, @priority, @notes, 0,
      datetime('now'), datetime('now')
    )
  `).run({ ...issue, priority: null });
}

const seed = db.transaction(() => {
  wipeDemo();
  ensureAreas();
  const { previous, current } = ensureSurroundingWeeks();
  const currentMeta = getWeekMeta(new Date());
  const currentStart = parseISO(currentMeta.weekStartDate);
  const areas = getAreas();
  const previousStart = addWeeks(currentStart, -1);

const demoIssues = [
  makeIssue(current, 1, {
    area_id: areaIdByName("Zdarzenia: OSHA, wycieki", areas),
    day_of_week: 2,
    reported_by: "WM",
    short_title: "Wyciek H2O przy linii PV.204",
    problem_description: "Rozszczelnienie na łączeniu po myciu CIP.",
    action_required: "Sprawdzić uszczelkę i potwierdzić brak ponownego wycieku.",
    owner: "UR / Marek",
    due_date: formatISO(addDays(currentStart, 1), { representation: "date" }),
    is_in_progress: 0,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "new",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: "Wstrzymano uruchomienie na 20 min."
  }),
  makeIssue(current, 2, {
    area_id: areaIdByName("Near-miss", areas),
    day_of_week: 3,
    reported_by: "AN",
    short_title: "Wózek przejechał przez strefę pieszą bez sygnału",
    problem_description: "Operator ominął wyznaczoną trasę.",
    action_required: "Przypomnienie zasad i kontrola oznakowania.",
    owner: "BHP / D. Mazur",
    due_date: formatISO(addDays(currentStart, 4), { representation: "date" }),
    is_in_progress: 1,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "in_progress",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: ""
  }),
  makeIssue(current, 1, {
    area_id: areaIdByName("Reklamacje", areas),
    day_of_week: 2,
    reported_by: "DM",
    short_title: "Klient X – odchylenie gramatury partii 24A",
    problem_description: "Reklamacja po odbiorze z magazynu.",
    action_required: "Analiza parametrów dozowania i korekta nastaw.",
    owner: "Jakość / M. Król",
    due_date: formatISO(addDays(currentStart, 3), { representation: "date" }),
    is_in_progress: 0,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "new",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: "Wymagany raport 8D."
  }),
  makeIssue(current, 0, {
    area_id: areaIdByName("Bariery, ryzyka dla realizacji planu produkcji i wysylek", areas),
    day_of_week: 1,
    reported_by: "RS",
    short_title: "Pompa PV.204 nie działa",
    problem_description: "Brak przepływu na sekcji A.",
    action_required: "Wymienić uszczelnienie i sprawdzić silnik.",
    owner: "UR / J. Polak",
    due_date: formatISO(addDays(currentStart, -1), { representation: "date" }),
    is_in_progress: 1,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "in_progress",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: "Przeterminowane o 1 dzień."
  }),
  makeIssue(current, 3, {
    area_id: areaIdByName("Dzialania UR i kontraktorow / Liczba pozwolen na prace", areas),
    day_of_week: 4,
    reported_by: "WM",
    short_title: "Przegląd mieszalnika M-14 zakończony",
    problem_description: "Planowany przegląd zakończony bez odchyleń.",
    action_required: "Potwierdzić dokumentację PTW.",
    owner: "UR / I. Rybak",
    due_date: formatISO(addDays(currentStart, 4), { representation: "date" }),
    is_in_progress: 1,
    is_done: 1,
    is_verified: 1,
    is_effective: 1,
    status: "done",
    verification_status: "verified",
    effectiveness_status: "works",
    notes: ""
  }),
  makeIssue(current, 4, {
    area_id: areaIdByName("Wysylki", areas),
    day_of_week: 5,
    reported_by: "DM",
    short_title: "Opóźnienie odbioru transportu do klienta Y",
    problem_description: "Przesunięcie slotu załadunkowego o 2h.",
    action_required: "Potwierdzić nowy ETA i zaktualizować plan.",
    owner: "Logistyka / K. Sowa",
    due_date: formatISO(addDays(currentStart, 4), { representation: "date" }),
    is_in_progress: 1,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "in_progress",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: ""
  }),
  makeIssue(current, 2, {
    area_id: areaIdByName("Operowanie sprzetem / Proces / Fazy sterowania", areas),
    day_of_week: 3,
    reported_by: "AN",
    short_title: "Brak możliwości fazy G5",
    problem_description: "Sterownik nie potwierdza przejścia receptury.",
    action_required: "Zweryfikować interlock i sygnały wejść.",
    owner: "Automatyka / P. Czarnecki",
    due_date: formatISO(addDays(currentStart, 2), { representation: "date" }),
    is_in_progress: 0,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "new",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: "Powtarzalne od trzech zmian."
  }),
  makeIssue(current, 4, {
    area_id: areaIdByName("Obsada", areas),
    day_of_week: 5,
    reported_by: "WM",
    short_title: "Brak operatora na nocnej zmianie",
    problem_description: "Absencja chorobowa bez zastępstwa.",
    action_required: "Potwierdzić przesunięcie z linii B.",
    owner: "Produkcja / J. Olek",
    due_date: formatISO(addDays(currentStart, 4), { representation: "date" }),
    is_in_progress: 1,
    is_done: 0,
    is_verified: 0,
    is_effective: 0,
    status: "in_progress",
    verification_status: "not_verified",
    effectiveness_status: "unknown",
    notes: ""
  }),
  makeIssue(previous, 0, {
    area_id: areaIdByName("Surowce i opakowania / produkt gotowy / produkcja w toku", areas),
    day_of_week: 1,
    reported_by: "DM",
    short_title: "PE-231 – problem z przesyłem",
    problem_description: "Niestabilne podawanie surowca na wejściu.",
    action_required: "Wyregulować zawór i sprawdzić czujnik poziomu.",
    owner: "UR / P. Lis",
    due_date: formatISO(addDays(previousStart, 2), { representation: "date" }),
    is_in_progress: 1,
    is_done: 1,
    is_verified: 1,
    is_effective: 1,
    status: "done",
    verification_status: "verified",
    effectiveness_status: "works",
    notes: ""
  }),
  makeIssue(previous, 1, {
    area_id: areaIdByName("Zmiany w planie produkcji, transport", areas),
    day_of_week: 2,
    reported_by: "WM",
    short_title: "Awaryjna zmiana planu dla SKU 8821",
    problem_description: "Brak opakowań po stronie dostawcy.",
    action_required: "Przeliczyć kolejkę i potwierdzić nowy transport.",
    owner: "Planowanie / M. Ruta",
    due_date: formatISO(addDays(previousStart, 1), { representation: "date" }),
    is_in_progress: 1,
    is_done: 1,
    is_verified: 0,
    is_effective: 0,
    status: "done",
    verification_status: "rejected",
    effectiveness_status: "does_not_work",
    notes: "Temat wraca do analizy."
  })
];

  for (const issue of demoIssues) {
    insertIssue(issue);
  }

  refreshBoardForWeek(previous.id);
  refreshBoardForWeek(current.id);

  const insertTopic = db.prepare(`
    INSERT INTO topics (title, section, description, reported_by, urgent, status, resolution, created_at, discussed_at)
    VALUES (@title, @section, @description, @reported_by, @urgent, @status, @resolution, datetime('now', @ago), @discussed_at)
  `);
  const demoTopics = [
    { title: "Śliska posadzka przy rampie 3 po myciu", section: "BEZPIECZEŃSTWO", description: "Rano kilka osób się poślizgnęło, brak oznakowania mokrej podłogi.", reported_by: "AN", urgent: 1, ago: "-3 hours" },
    { title: "Brak środków ochrony słuchu przy kompresorowni", section: "BEZPIECZEŃSTWO", description: "Pojemnik na zatyczki pusty od dwóch dni.", reported_by: "WM", urgent: 0, ago: "-5 hours" },
    { title: "Czy próbki z partii 24A wróciły z laboratorium?", section: "JAKOŚĆ", description: "", reported_by: "DM", urgent: 0, ago: "-2 hours" },
    { title: "Plan urlopów na okres świąteczny – obsada zmiany C", section: "ZASOBY", description: "Trzeba potwierdzić zastępstwa na 27–31.12.", reported_by: "RS", urgent: 0, ago: "-1 hours" },
    { title: "Hałas łożyska na pompie P-12", section: "AWARIE", description: "", reported_by: "WM", urgent: 0, ago: "-1 days", status: "discussed", resolution: "UR sprawdzi w czwartek na postoju.", discussed_at: new Date().toISOString() }
  ];
  for (const topic of demoTopics) {
    insertTopic.run({ status: "open", resolution: null, discussed_at: null, ...topic });
  }
});

export function seedDemo() {
  seed();
  console.log("Demo data seeded");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seedDemo();
}
