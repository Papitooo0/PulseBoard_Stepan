// Polish plural: plural(5, "problem", "problemy", "problemów") -> "5 problemów"
export function plural(count, one, few, many) {
  const tens = count % 100;
  const ones = count % 10;
  const usesFew = ones >= 2 && ones <= 4 && (tens < 12 || tens > 14);
  return `${count} ${count === 1 ? one : usesFew ? few : many}`;
}
