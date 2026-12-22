import { locale, t } from "../i18n";

/** Local-time YYYY-MM-DD key for a date. */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function isSameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

/** Sunday that starts the week containing `d`. */
export function startOfWeek(d: Date): Date {
  return addDays(startOfDay(d), -d.getDay());
}

export const fmtLong = (d: Date) =>
  new Intl.DateTimeFormat(locale(), {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);
export const fmtWeekdayLong = (d: Date) =>
  new Intl.DateTimeFormat(locale(), {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(d);
export const fmtWeekdayShort = (d: Date) =>
  new Intl.DateTimeFormat(locale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
export const fmtDayMonthYear = (d: Date) =>
  new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
export const fmtMonthDay = (d: Date) =>
  new Intl.DateTimeFormat(locale(), { month: "short", day: "numeric" }).format(
    d,
  );
export const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat(locale(), { hour: "numeric", minute: "2-digit" }).format(
    d,
  );

export function relativeDayLabel(d: Date, today: Date): string {
  const diff = Math.round(
    (startOfDay(today).getTime() - startOfDay(d).getTime()) / 86_400_000,
  );
  if (diff === 0) return t("Today");
  if (diff === 1) return t("Yesterday");
  return new Intl.DateTimeFormat(locale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(d);
}
