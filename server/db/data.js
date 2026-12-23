export const AREA_SEED = [
  ["BEZPIECZEŃSTWO", "Zdarzenia: OSHA, wycieki", 1],
  ["BEZPIECZEŃSTWO", "Near-miss", 2],
  ["BEZPIECZEŃSTWO", "Pozytywne obserwacje, usprawnienia", 3],
  ["BEZPIECZEŃSTWO", "Zagrożenia", 4],
  ["JAKOŚĆ", "Reklamacje", 5],
  ["JAKOŚĆ", "RIG", 6],
  ["JAKOŚĆ", "Surowce i opakowania / produkt gotowy / produkcja w toku", 7],
  ["AWARIE", "Bariery, ryzyka dla realizacji planu produkcji i wysyłek", 8],
  ["UR, PROJEKTY", "Działania UR i kontraktorów / Liczba pozwoleń na pracę", 9],
  ["LOGISTYKA", "Wysyłki", 10],
  ["LOGISTYKA", "Zmiany w planie produkcji, transport", 11],
  ["ZMIANY", "Operowanie sprzętem / Proces / Fazy sterowania", 12],
  ["ZASOBY", "Obsada", 13]
];

export const DAYS = [
  { value: 1, label: "Poniedziałek" },
  { value: 2, label: "Wtorek" },
  { value: 3, label: "Środa" },
  { value: 4, label: "Czwartek" },
  { value: 5, label: "Piątek" },
  { value: 6, label: "Sobota" },
  { value: 7, label: "Niedziela" }
];

// Compares names ignoring Polish diacritics and case, so areas stored
// before the switch to diacritics ("BEZPIECZENSTWO") are matched and
// renamed instead of duplicated.
export function normalizeName(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase()
    .trim();
}
