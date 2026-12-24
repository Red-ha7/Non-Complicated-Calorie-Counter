import type { LibrarySnack, Macros, Snack } from "../types";
import { count, t } from "../i18n";

/** One snack the person tends to eat, with the serving they usually pick. */
export type QuickItem = Macros & {
  key: string;
  name: string;
  calories: number;
  /** Times logged (0 for a saved snack that has never been logged) */
  count: number;
  /** Times logged in the last 7 days, today included */
  weekCount: number;
  /** When it was last logged, in ms (0 if never) */
  lastAt: number;
};

type Row = Pick<Snack, "name" | "calories" | "protein" | "carbs" | "fat" | "at">;

const DAY = 86_400_000;

/** A food is "usual" once it has been eaten this many times within the last 7 days. */
export const USUAL_MIN = 2;

export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Frequency first, with a boost for foods eaten lately that halves every week. */
const score = (count: number, lastAt: number, now: number) =>
  count + 3 * Math.pow(0.5, Math.max(0, now - lastAt) / (7 * DAY));

/**
 * Turns the log history into a ranked "usual snacks" list: one entry per food (no duplicates),
 * using the serving size that was chosen most often. Saved library snacks follow the ranked ones.
 */
export function buildQuickItems(history: Row[], library: LibrarySnack[], now = Date.now()): QuickItem[] {
  type Variant = Macros & { calories: number; count: number; lastAt: number };
  const today = new Date(now);
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6).getTime();
  const groups = new Map<string, { name: string; count: number; weekCount: number; lastAt: number; variants: Map<number, Variant> }>();

  for (const s of history) {
    const key = norm(s.name);
    if (!key) continue;
    const at = Date.parse(s.at) || 0;
    const g = groups.get(key) ?? { name: s.name.trim(), count: 0, weekCount: 0, lastAt: 0, variants: new Map<number, Variant>() };
    g.count += 1;
    if (at >= weekStart) g.weekCount += 1;
    if (at >= g.lastAt) {
      g.lastAt = at;
      g.name = s.name.trim();
    }
    const v = g.variants.get(s.calories) ?? {
      calories: s.calories,
      protein: s.protein,
      carbs: s.carbs,
      fat: s.fat,
      count: 0,
      lastAt: 0,
    };
    v.count += 1;
    v.lastAt = Math.max(v.lastAt, at);
    g.variants.set(s.calories, v);
    groups.set(key, g);
  }

  const ranked: QuickItem[] = [...groups.entries()]
    .map(([key, g]) => {
      const best = [...g.variants.values()].sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)[0];
      return {
        key,
        name: g.name,
        calories: best.calories,
        protein: best.protein,
        carbs: best.carbs,
        fat: best.fat,
        count: g.count,
        weekCount: g.weekCount,
        lastAt: g.lastAt,
      };
    })
    .sort((a, b) => score(b.count, b.lastAt, now) - score(a.count, a.lastAt, now) || b.lastAt - a.lastAt);

  const seen = new Set(ranked.map((r) => r.key));
  const saved: QuickItem[] = [];
  for (const l of library) {
    const key = norm(l.name);
    if (seen.has(key)) continue;
    seen.add(key);
    saved.push({ key, name: l.name, calories: l.calories, protein: l.protein, carbs: l.carbs, fat: l.fat, count: 0, weekCount: 0, lastAt: 0 });
  }
  return [...ranked, ...saved];
}

/** "today", "yesterday", "3 days ago", by calendar day rather than by hours. */
export function relativeDay(ms: number, now = new Date()): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(new Date(ms))) / DAY);
  if (days <= 0) return t("today");
  if (days === 1) return t("yesterday");
  if (days < 14) return count("daysAgo", days);
  return count("weeksAgo", Math.round(days / 7));
}

/** Small line under a snack name: how often and when it was last logged. */
export function quickMeta(item: QuickItem): string {
  if (!item.count) return t("Saved");
  return t("{n}× · last {when}", { n: item.count, when: relativeDay(item.lastAt) });
}

/** Scales a number by a serving multiplier. */
export const scaleBy = (n: number, m: number) => Math.round(n * m);
