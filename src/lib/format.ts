const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const SMALL_WORDS = new Set(["de", "del", "la", "las", "los", "y"]);
const whole = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const dayMonth = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

export function cop(value: number): string {
  if (value >= 1e12) return `$${decimal.format(value / 1e12)} billones`;
  if (value >= 1e9) return `$${decimal.format(value / 1e9)} mil M`;
  if (value >= 1e6) return `$${decimal.format(value / 1e6)} M`;
  return `$${whole.format(value)}`;
}

export function place(name: string): string {
  return name
    .split("/")[0]
    .toLowerCase()
    .split(" ")
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

export function number(value: number): string {
  return whole.format(value);
}

export function percent(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : "0%";
}

export function date(value: string | null): string {
  return value ? dayMonth.format(new Date(value)) : "";
}

export function sentence(text: string, length = 150): string {
  const clean = text.replace(/\s+/g, " ").trim().toLowerCase();
  const cut = clean.length > length ? `${clean.slice(0, length).trimEnd()}…` : clean;
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}
