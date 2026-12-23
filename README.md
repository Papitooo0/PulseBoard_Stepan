# PulseBoard MVP

Cyfrowa tablica problemow produkcyjnych zbudowana zgodnie ze `SPEC_v2.md`.

## Stack

- Backend: Node.js + Express + SQLite (`better-sqlite3`)
- Frontend: React + Vite + Tailwind CSS
- Komunikacja: REST API + polling `GET /api/board/:weekId/status` co 5s w trybie TV

## Uruchomienie

Wymagany Node.js w wersji 22-26 (sprawdzone na 22.24.0 i 26.14.0).

```bash
npm install
npm run dev
```

Aplikacja frontendowa startuje na `http://localhost:3000`, a API na `http://localhost:3001`.

## Dostepne skrypty

```bash
npm run migrate
npm run seed
npm run reset-demo
npm run build
```

## Tryb demo (`DEMO_MODE`)

`npm run dev` i testy E2E uruchamiaja API z `DEMO_MODE=1`: pusta baza jest automatycznie
wypelniana danymi demo, a endpoint `POST /api/demo/reset` jest dostepny (uzywaja go testy E2E;
w interfejsie nie ma juz przycisku Reset demo).

Bez `DEMO_MODE=1` (np. produkcja pod PM2) pusta baza startuje z pusta tablica, a
`POST /api/demo/reset` zwraca 403 — nikt w sieci nie moze wyczyscic danych.
Reczny reset z konsoli serwera: `npm run reset-demo`.

## Logo Stepan

Logo jest w `public/logo-stepan.png` (biale na przezroczystym tle, ze stepan.com). Aplikacja uzywa go
jako maski CSS: w naglowku w kolorze Stepan, w trybie TV na bialo. Bez pliku pokazuje sie napis.

## Usuwanie problemow

Kosz (Problemy, Archiwum, okno edycji) to soft delete (`archived = 1`). Usuwa caly problem,
lacznie z jego kopiami przeniesionymi do kolejnych tygodni. Endpoint: `DELETE /api/issues/:id`.

## Tematy na spotkanie

Zakladka **Tematy**: kazdy (bez logowania, z inicjalami) dopisuje sprawe do omowienia na
porannym spotkaniu, w jednej z 7 sekcji tablicy, opcjonalnie jako *pilne*. Na spotkaniu
temat oznacza sie jako **omowiony** (z ustaleniami) albo przenosi **na tablice** jako problem
(formularz z przepisanym tytulem i opisem). Tematy nie sa pokazywane w trybie TV.
API: `GET/POST /api/topics`, `PATCH/DELETE /api/topics/:id`.

## Funkcje MVP

- Tablica tygodniowa z sekcjami, obszarami i statusami komorek
- Widok TV pod `http://localhost:3000?mode=tv` (ciemny motyw) lub `http://localhost:3000?mode=tv&theme=light` (jasny motyw)
- Panel boczny z widokiem komorki i sekcji
- Tworzenie i edycja problemow
- Lista wszystkich problemow z filtrami
- Demo danych dla 2 tygodni (reset: `npm run reset-demo`)

## API

- `GET /api/health`
- `GET /api/weeks`
- `GET /api/board/:weekId`
- `GET /api/board/:weekId/status`
- `GET /api/areas`
- `GET /api/issues`
- `POST /api/issues`
- `PUT /api/issues/:id`
- `PATCH /api/board/cells/:id/override`
- `POST /api/demo/reset`
