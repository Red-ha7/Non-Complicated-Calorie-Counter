import { localizedIdeas } from "../i18n/ideas";
import type { Idea, Macros } from "../types";
import { norm } from "./history";

export type Suggestion = Macros & { key: string; name: string; calories: number; parts: string[] };

const toSuggestion = (i: Idea): Suggestion => ({
  key: i.id,
  name: i.name,
  calories: i.calories,
  protein: i.protein,
  carbs: i.carbs,
  fat: i.fat,
  parts: [i.id],
});

/** Single ideas, plus pairs of light ones so a combination is something a person would really eat together. */
function candidates() {
  const ideas = localizedIdeas();
  const singles = ideas.map(toSuggestion);
  const pairs: Suggestion[] = [];
  const light = ideas.filter((i) => i.calories <= 250);
  for (let a = 0; a < light.length; a++) {
    for (let b = a + 1; b < light.length; b++) {
      const x = light[a];
      const y = light[b];
      pairs.push({
        key: `${x.id}+${y.id}`,
        name: `${x.name} + ${y.name}`,
        calories: x.calories + y.calories,
        protein: x.protein + y.protein,
        carbs: x.carbs + y.carbs,
        fat: x.fat + y.fat,
        parts: [x.id, y.id],
      });
    }
  }
  return { singles, pairs };
}

// Remembered for this visit so the next time the sheet opens it leads with different ideas.
let recent: string[] = [];
export const recentSuggestions = () => new Set(recent);
export const rememberSuggestions = (keys: string[]) => {
  recent = [...new Set([...keys, ...recent])].slice(0, 12);
};

/**
 * Three suggestions that fit what is left of today's snack goal. Anything near the remaining
 * calories ranks first; ideas already logged today or shown recently rank lower. `round` rotates
 * through the best candidates for "Shuffle".
 */
export function suggestSnacks(
  remaining: number,
  avoid: Set<string>,
  loggedToday: Set<string>,
  round: number,
): Suggestion[] {
  const cap = remaining > 0 ? remaining : Infinity;
  const { singles, pairs } = candidates();
  let pool = [...singles, ...(remaining >= 300 ? pairs : [])].filter((s) => s.calories <= cap);
  if (!pool.length) pool = [...singles].sort((a, b) => a.calories - b.calories).slice(0, 9); // goal reached: lightest options

  const rank = (s: Suggestion) =>
    (cap === Infinity ? -s.calories / 1000 : s.calories / cap) - (avoid.has(s.key) ? 0.5 : 0) - (loggedToday.has(norm(s.name)) ? 1 : 0);
  const top = pool.sort((a, b) => rank(b) - rank(a)).slice(0, 12);

  const start = (round * 3) % top.length;
  const ordered = [...top.slice(start), ...top.slice(0, start)];
  const picked: Suggestion[] = [];
  const used = new Set<string>();
  for (const s of ordered) {
    if (s.parts.some((p) => used.has(p))) continue; // no two suggestions share an ingredient idea
    picked.push(s);
    s.parts.forEach((p) => used.add(p));
    if (picked.length === 3) break;
  }
  return picked;
}

/** Easy, well-rated ideas to show someone with no history yet. */
export const popularStarters = (): Suggestion[] =>
  localizedIdeas()
    .filter((i) => i.ease === "Very Easy")
    .sort((a, b) => b.taste - a.taste)
    .slice(0, 3)
    .map(toSuggestion);
