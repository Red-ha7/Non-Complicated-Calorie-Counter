import { useSyncExternalStore } from "react";
import { ar } from "./ar";

/**
 * Two languages, chosen by the person and remembered in this browser.
 * App re-renders everything when the language changes, so components simply call t().
 */
export type Lang = "en" | "ar";
export type TKey = keyof typeof ar;
type Vars = Record<string, string | number>;

const STORE_KEY = "nc3.lang";

/** English text that differs from its key. */
const en: Partial<Record<TKey, string>> = {
  "Average weight": "Average",
  "privacy":
    "Privacy: your snacks and profile are stored in your account and visible only to you. AI estimates send the text or photo you give them to Google’s Gemini AI (free-tier data may be used by Google to improve its products), and product searches go to Open Food Facts. Vercel Analytics counts visits without cookies. Nothing is sold or used for ads.",
  "ideas-intro":
    "Ten easy snacks for gaining weight, gathered from Cleveland Clinic, Healthline, food blogs and the r/gainit community. Ranked by popularity, ease, taste and calorie density. Tap one for the full recipe.",
};

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === "ar" || saved === "en") return saved;
  } catch {
    // storage blocked: fall back to the browser's language
  }
  return typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("ar") ? "ar" : "en";
}

let lang: Lang = initialLang();
const listeners = new Set<() => void>();

function applyToPage() {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = t("NC³ — Non-Complicated");
}

export const getLang = () => lang;

export function setLang(next: Lang) {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(STORE_KEY, next);
  } catch {
    // storage blocked: the choice lasts for this visit
  }
  applyToPage();
  listeners.forEach((l) => l());
}

export function useLang(): Lang {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getLang);
}

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;

export function t(key: TKey, vars?: Vars): string {
  return fill(lang === "ar" ? ar[key] : (en[key] ?? key), vars);
}

/** For text that arrives at run time (server messages, stored option values): translated if known. */
export function tx(text: string): string {
  return Object.prototype.hasOwnProperty.call(ar, text) ? t(text as TKey) : text;
}

// ───────── counting ─────────
type Unit = "day" | "item" | "week" | "daysAgo" | "weeksAgo" | "cal";
type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

const EN: Record<Unit, Forms> = {
  day: { one: "{n} day", other: "{n} days" },
  item: { one: "{n} item", other: "{n} items" },
  week: { one: "{n} week", other: "{n} weeks" },
  daysAgo: { one: "{n} day ago", other: "{n} days ago" },
  weeksAgo: { one: "{n} week ago", other: "{n} weeks ago" },
  cal: { other: "{n} cal" },
};

const AR: Record<Unit, Forms> = {
  day: { one: "يوم واحد", two: "يومين", few: "{n} أيام", many: "{n} يوم", other: "{n} يوم" },
  item: { one: "صنف واحد", two: "صنفين", few: "{n} أصناف", many: "{n} صنف", other: "{n} صنف" },
  week: { one: "أسبوع", two: "أسبوعين", few: "{n} أسابيع", many: "{n} أسبوع", other: "{n} أسبوع" },
  daysAgo: { one: "من يوم", two: "من يومين", few: "من {n} أيام", many: "من {n} يوم", other: "من {n} يوم" },
  weeksAgo: { one: "من أسبوع", two: "من أسبوعين", few: "من {n} أسابيع", many: "من {n} أسبوع", other: "من {n} أسبوع" },
  cal: { one: "سعرة وحدة", two: "سعرتين", few: "{n} سعرات", other: "{n} سعرة" },
};

const rules = { en: new Intl.PluralRules("en"), ar: new Intl.PluralRules("ar") };

export function count(unit: Unit, n: number, shown: string | number = n): string {
  const forms = (lang === "ar" ? AR : EN)[unit];
  return fill(forms[rules[lang].select(n)] ?? forms.other, { n: shown });
}

/** Keeps a run of numbers and symbols (like 60–65 or +0/550) reading left to right inside Arabic text. */
export const ltr = (s: string | number) => `\u2066${s}\u2069`;

/** Locale for dates and numbers. Arabic uses the Gregorian calendar and the same digits people type. */
export const locale = () => (lang === "ar" ? "ar-u-ca-gregory-nu-latn" : "en-US");

if (typeof document !== "undefined") applyToPage();
