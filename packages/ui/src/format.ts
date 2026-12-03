const DEFAULT_LOCALE = "he-IL";

export function formatMoney(cents: number, currency = "ILS", locale = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} דק׳`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (remainder === 0) return hours === 1 ? "שעה" : `${hours} שעות`;
  return hours === 1 ? `שעה ו-${remainder} דק׳` : `${hours} שע׳ ו-${remainder} דק׳`;
}
