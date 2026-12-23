# Cyfrowa tablica problemów produkcyjnych — Specyfikacja MVP v2

> **Zmiany vs v1** oznaczone są tagiem `[ZMIANA]` z wyjaśnieniem.

---

## Co budujesz

MVP webaplikacji odwzorowującej fizyczną tablicę problemów produkcyjnych. Tablica wisi w fabryce, używana jest na codziennych spotkaniach międzydziałowych (poziom 3, godz. 8:00). Prowadzący: Kierownik Produkcji. Zastępuje: Starszy Mistrz Produkcji.

To NIE jest kanban, NIE jest task manager, NIE jest system lean. To cyfrowy odpowiednik fizycznej tablicy z kolorowymi magnesami i karteczkami.

---

## Stack technologiczny

- **Backend:** Node.js + Express + SQLite (better-sqlite3)
- **Frontend:** React (Vite) + Tailwind CSS
- **Komunikacja:** REST API (JSON) + polling co 5s dla trybu TV `[ZMIANA]`
- **Brak:** logowania, autoryzacji, ról, websocketów, e-maili, uploadu plików

Cały projekt musi dać się uruchomić jednym `npm install && npm run dev`.

---

## Główny widok — tablica tygodniowa

Ekran zajmuje 100% dostępnej przestrzeni. Wygląda jak fizyczna tablica:

```
               │  Poniedziałek    │  Wtorek          │  Środa     │  Czwartek  │  Piątek    │
───────────────┼──────────────────┼──────────────────┼────────────┼────────────┼────────────┤
BEZPIECZEŃSTWO │                  │                  │            │            │            │
  Zdarzenia    │  🟢              │  🔴 Wyciek H2O  │  🟢        │  🟢        │  ⬜        │
  Near-miss    │  🟢              │  🟢              │  🟡 Uwaga  │  🟢        │  🟢        │
  ...          │                  │                  │            │            │            │
───────────────┼──────────────────┼──────────────────┼────────────┼────────────┼────────────┤
JAKOŚĆ         │                  │                  │            │            │            │
  Reklamacje   │  🟢              │  🔴 Klient X    │  🟢        │  🟢        │  🟢        │
  ...          │                  │                  │            │            │            │
```

### Kolumny i wiersze

- **Kolumny:** Poniedziałek–Piątek (kod gotowy na łatwe dodanie Sob/Ndz)
- **Wiersze:** konfigurowalne obszary/kategorie grupowane w sekcje (dane w DB, nie hardcode)
- **Sekcje** wyświetlane jako pionowe nagłówki po lewej stronie, grupujące kilka obszarów `[ZMIANA: dodano sekcje jako widoczny element UI, nie tylko pole w DB — tak jak na fizycznej tablicy]`

### Komórki tablicy `[ZMIANA: kluczowa zmiana]`

Na fizycznej tablicy obok magnesa leży **karteczka z krótkim opisem problemu**. Prowadzący spotkanie patrzy na TV i od razu widzi *co* się wydarzyło, bez klikania.

Każda komórka zawiera:
- **Kolorowy magnes** (green / yellow / red / empty) — duży, czytelny z 5 metrów
- **Krótkie tytuły problemów** (max 2–3 linie tekstu) przypisanych do tej komórki — widoczne bezpośrednio, bez interakcji
- Jeśli problemów jest więcej niż 2–3, pokazuj pierwsze + „+N więcej"

> **Uzasadnienie:** To jest najważniejsza różnica vs v1. Na spotkaniu prowadzący mówi: „widzę tu HDO – brak środka czyszczącego, kto się tym zajmuje?" — nie musi klikać. Tryb TV musi to wspierać.

**Kliknięcie komórki** → panel boczny (prawa strona) z pełną listą problemów tej komórki — tablica pozostaje widoczna.

### Nawigacja tygodni

Przyciski ◀ tydzień ▶ nad tablicą, domyślnie bieżący tydzień.

### Wygląd i UX

UX priorytet: użytkownik prowadzi spotkanie patrząc na telewizor. Duże elementy, wysoki kontrast, minimum kliknięć. Wygląd **profesjonalny i przemysłowy**, nie marketingowy.

- Ciemne tło (slate/zinc) z jasnymi elementami
- Font bezszeryfowy, duży rozmiar bazowy
- Magnesy jako wyraziste kolorowe kółka z cieniem (efekt 3D jak fizyczny magnes)

---

## Tryb TV `[ZMIANA: nowy]`

Parametr URL `?mode=tv` włącza tryb przeznaczony na telewizor/monitor w hali produkcyjnej:

- Ukrywa nawigację, nagłówki, przyciski edycji
- Tablica zajmuje 100% ekranu
- Kliknięcie/dotyk nie otwiera panelu bocznego (tryb tylko do odczytu)
- **Auto-refresh co 5 sekund** — frontend odpytuje lekki endpoint statusowy i odświeża dane
- Adres na TV: `http://192.168.x.x:3000?mode=tv`

### Lekki endpoint dla pollingu `[ZMIANA: nowy]`

```
GET /api/board/:weekId/status
```

Zwraca tylko statusy komórek (computed_status + manual_override + lista tytułów issues), bez pełnych danych problemów. Mały payload, szybki render.

---

## Panel boczny (po kliknięciu komórki)

Otwiera się na tej samej stronie, bez nawigacji. Zawiera:

- Nagłówek: **nazwa sekcji → nazwa obszaru + dzień**
- Listę problemów przypisanych do tej komórki
- Przycisk „Dodaj problem" → formularz inline lub modal
- Kliknięcie problemu → edycja inline lub modal
- Możliwość ręcznego nadpisania statusu komórki (override)

### `[ZMIANA]` Widok per sekcja

Na fizycznej tablicy listy szczegółowe (kartki A4 po prawej stronie) są pogrupowane **per kategoria/dział** (np. „Operacyjno procesowe", „Utrzymanie ruchu"), a nie per komórka. Obejmują problemy z wielu dni i tygodni.

Dlatego panel boczny powinien mieć **przełącznik widoku**:
- **Widok komórki** (domyślny po kliknięciu) — problemy z danego dnia × obszar
- **Widok sekcji** — wszystkie problemy z danej sekcji w bieżącym tygodniu, pogrupowane po dniach

---

## Model danych

```sql
areas (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,           -- np. "Zdarzenia: OSHA, wycieki"
  section TEXT NOT NULL,        -- np. "BEZPIECZEŃSTWO"
  sort_order INTEGER NOT NULL,
  is_active BOOLEAN DEFAULT 1
)

weeks (
  id INTEGER PRIMARY KEY,
  week_start_date TEXT NOT NULL,  -- ISO date, poniedziałek
  iso_week INTEGER NOT NULL,
  year INTEGER NOT NULL
)

board_cells (
  id INTEGER PRIMARY KEY,
  week_id INTEGER REFERENCES weeks(id),
  area_id INTEGER REFERENCES areas(id),
  day_of_week INTEGER NOT NULL,       -- 1=Pon, 2=Wt, ..., 5=Pt
  computed_status TEXT,                -- green | yellow | red | empty
  manual_override_status TEXT,         -- green | yellow | red | NULL
  notes TEXT,
  UNIQUE(week_id, area_id, day_of_week)
)

issues (
  id INTEGER PRIMARY KEY,
  week_id INTEGER REFERENCES weeks(id),
  area_id INTEGER REFERENCES areas(id),
  day_of_week INTEGER NOT NULL,

  reported_at TEXT,                     -- ISO datetime
  reported_by TEXT,                     -- inicjały, np. "WM", "DM", "AN"
  short_title TEXT NOT NULL,            -- [ZMIANA] NOT NULL — to jest wyświetlane na tablicy

  problem_description TEXT,
  action_required TEXT,                 -- "Co należy wykonać"
  owner TEXT,                           -- "Do kiedy/kto" — osoba odpowiedzialna
  due_date TEXT,                        -- ISO date

  status TEXT DEFAULT 'new',
      -- new | in_progress | done
      -- [ZMIANA] usunięto "blocked" — na fizycznej tablicy nie ma takiego statusu;
      --          pipeline to: W trakcie → Wykonane → Weryfikacja → Czy działa?

  verification_status TEXT DEFAULT 'not_verified',
      -- not_verified | verified | rejected

  effectiveness_status TEXT DEFAULT 'unknown',
      -- unknown | works | does_not_work

  priority TEXT DEFAULT 'medium',
      -- low | medium | high
      -- [ZMIANA] domyślnie "medium", pole opcjonalne w formularzu
      -- Na fizycznej tablicy nie ma priorytetu — wynika z kontekstu

  notes TEXT,
  archived BOOLEAN DEFAULT 0,          -- soft delete

  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
)
```

### `[ZMIANA]` Uwagi do modelu

1. **`short_title` jest NOT NULL** — to pole wyświetlane bezpośrednio na komórce tablicy. Bez niego tablica jest bezużyteczna.
2. **`reported_by`** — na fizycznej tablicy to inicjały (WM, DM, AN, R.Sz.). Pole tekstowe, nie FK do tabeli użytkowników.
3. **`status`** — uproszczony do 3 stanów (`new`, `in_progress`, `done`). Na fizycznej tablicy pipeline to: zgłoszone → w trakcie → wykonane → weryfikacja → czy działa. Stany „weryfikacja" i „czy działa" to osobne pola (`verification_status`, `effectiveness_status`), nie statusy główne.
4. **`priority`** — opcjonalne, nie widnieje na fizycznej tablicy.

---

## Reguły biznesowe statusu komórki

1. Jeśli `manual_override_status` jest ustawiony → użyj go.
2. W przeciwnym razie wylicz z issues:
   - Brak issues → `empty`
   - Jakikolwiek issue `new` (niezaczęty) → `red`
   - Wszystkie issues `done` + `verified` + `works` → `green`
   - Mix / coś `in_progress` / częściowo zrobione → `yellow`
3. Jeśli `due_date` minął a `status ≠ done` → oznacz w UI jako **przeterminowany** (czerwona obwódka, ikona ⚠️ albo wyróżniony tekst — na fizycznej tablicy robią to różowym zakreślaczem z liczbą godzin/dni opóźnienia).

---

## Widoki aplikacji

### 1. Tablica tygodniowa (główny widok)

Opisany wyżej. Obsługuje tryb normalny i tryb TV.

### 2. Lista wszystkich problemów

Tabela z filtrowaniem:
- Dzień, obszar/sekcja, status, owner, termin
- Wyszukiwanie tekstowe (tytuł + opis)
- Sortowanie po kolumnach

`[ZMIANA]` Dodano filtrowanie po sekcji (nie tylko po obszarze) — odpowiada fizycznym listom „Operacyjno procesowe", „Utrzymanie ruchu".

### 3. Formularz problemu

Tworzenie/edycja — najlepiej jako modal lub panel boczny, nie osobna strona.

Pola formularza (w kolejności od fizycznej tablicy):

| Pole | Wymagane | Uwagi |
|------|----------|-------|
| Obszar | Tak | dropdown z areas |
| Dzień | Tak | domyślnie dziś |
| Data zgłoszenia | Tak | autofill = teraz |
| Zgłaszający (reported_by) | Tak | pole tekstowe, inicjały |
| Krótki tytuł | **Tak** | widoczny na tablicy! |
| Opis problemu | Nie | szczegóły |
| Co należy wykonać | Nie | action plan |
| Do kiedy / kto (owner) | Nie | osoba + termin |
| Due date | Nie | kalendarz |
| Status | Tak | domyślnie "new" |
| Weryfikacja | Nie | domyślnie "not_verified" |
| Czy działa? | Nie | domyślnie "unknown" |
| Priorytet | Nie | domyślnie "medium" |
| Notatki | Nie | dodatkowe |

### 4. Archiwum tygodni

Przełączanie między tygodniami — dane nie znikają. Nawigacja ◀ ▶ + możliwość skoku do konkretnego tygodnia.

---

## Obszary i sekcje (seed) `[ZMIANA: doprecyzowano na podstawie fizycznej tablicy]`

| Sekcja | Obszar | sort_order |
|--------|--------|------------|
| BEZPIECZEŃSTWO | Zdarzenia: OSHA, wycieki | 1 |
| BEZPIECZEŃSTWO | Near-miss | 2 |
| BEZPIECZEŃSTWO | Pozytywne obserwacje, usprawnienia | 3 |
| BEZPIECZEŃSTWO | Zagrożenia | 4 |
| JAKOŚĆ | Reklamacje | 5 |
| JAKOŚĆ | RIG | 6 |
| JAKOŚĆ | Surowce i opakowania / produkt gotowy / produkcja w toku | 7 |
| AWARIE | Bariery, ryzyka dla realizacji planu produkcji i wysyłek | 8 |
| UR, PROJEKTY | Działania UR i kontraktorów / Liczba pozwoleń na pracę | 9 |
| LOGISTYKA | Wysyłki | 10 |
| LOGISTYKA | Zmiany w planie produkcji, transport | 11 |
| ZMIANY | Operowanie sprzętem / Proces / Fazy sterowania | 12 |
| ZASOBY | Obsada | 13 |

---

## Seed danych demo

Przygotuj dane dla 2 tygodni:
- Kilka komórek zielonych, kilka czerwonych, kilka żółtych, kilka pustych
- Kilka problemów przeterminowanych (z różowym wyróżnieniem, jak na fizycznej tablicy)
- Kilka zamkniętych i zweryfikowanych
- Problemy z realistycznymi tytułami (np. „Pompa PV.204 nie działa", „PE-231 – problem z przesyłem", „Brak możliwości fazy G5")
- Przycisk **„Reset demo"** do przywrócenia danych startowych

---

## Wymagania techniczne

- Walidacja formularzy frontend + backend
- Endpoint `/api/health`
- Endpoint `/api/board/:weekId/status` (lekki, dla pollingu TV) `[ZMIANA: nowy]`
- Sensowna obsługa błędów
- Migracje / schema DB w osobnym pliku
- Seed w osobnym skrypcie
- Czytelna struktura katalogów
- README z instrukcją uruchomienia

---

## Czego NIE rób

- Nie buduj kanbana
- Nie buduj generycznego task managera
- Nie dodawaj logowania, ról, uprawnień
- Nie dodawaj websocketów, powiadomień, uploadu
- Nie komplikuj architektury — to MVP
- Nie generuj całego kodu w jednym bloku — pracuj etapami

---

## Etapy budowy

1. Struktura projektu + model danych + migracje
2. Backend (API + DB + seed)
3. Frontend — tablica (główny widok + tryb TV)
4. Frontend — panel boczny + formularz
5. Frontend — lista problemów + archiwum
6. Demo mode + README

Po każdym etapie pokaż wynik i przejdź do następnego.
