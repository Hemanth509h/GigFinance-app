const pad = (value: number) => String(value).padStart(2, "0");

/** Today in the phone's time zone. toISOString() is UTC, so it gives
 * yesterday in India until 05:30. */
export function localToday(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** True only for a real calendar date written as YYYY-MM-DD. */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const CURRENCIES: Record<string, { symbol: string; locale: string }> = {
  INR: { symbol: "₹", locale: "en-IN" },
  USD: { symbol: "$", locale: "en-US" },
  EUR: { symbol: "€", locale: "en-IE" },
};

export function formatMoney(amount: number, currency = "INR"): string {
  const { symbol, locale } = CURRENCIES[currency] ?? CURRENCIES.USD;
  const value = Number(amount || 0);
  const text = Math.abs(value).toLocaleString(locale, {
    maximumFractionDigits: 0,
  });
  return `${value < 0 ? "-" : ""}${symbol}${text}`;
}
