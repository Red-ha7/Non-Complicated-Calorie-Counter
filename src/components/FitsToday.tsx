import { useEffect, useMemo, useState } from "react";
import { Lightbulb, Shuffle } from "lucide-react";
import { QuickRow } from "./QuickAdd";
import { useStore } from "../store";
import { dayKey } from "../lib/dates";
import { norm, scaleBy } from "../lib/history";
import { recentSuggestions, rememberSuggestions, suggestSnacks } from "../lib/suggest";

/** Three snacks that fit what is left of today's goal, each with a one-tap Add. Lives on the Ideas tab. */
export function FitsToday() {
  const { snacks, profile, logSnack } = useStore();
  const [round, setRound] = useState(0);
  const today = new Date();
  const key = dayKey(today);

  const eaten = snacks.filter((s) => s.on === key).reduce((sum, s) => sum + s.calories, 0);
  const remaining = profile.savedGoal - eaten;
  const loggedToday = useMemo(
    () => new Set(snacks.filter((s) => s.on === key).map((s) => norm(s.name))),
    [snacks, key],
  );
  const picks = useMemo(
    () => suggestSnacks(remaining, recentSuggestions(), loggedToday, round),
    [remaining, loggedToday, round],
  );
  useEffect(() => rememberSuggestions(picks.map((p) => p.key)), [picks]);

  if (!picks.length) return null;
  return (
    <section aria-label="Fits your day" className="fits-today">
      <div className="sec-head">
        <h2 className="quiet">
          <Lightbulb size={16} />
          {remaining > 0 ? `Fits your day · ${remaining} cal left` : "Goal reached · lightest ideas"}
        </h2>
        <button type="button" className="link" onClick={() => setRound((r) => r + 1)}>
          <Shuffle size={14} /> Shuffle
        </button>
      </div>
      <div className="qa-list">
        {picks.map((p) => (
          <QuickRow
            key={p.key}
            item={{ ...p, meta: `P ${p.protein}g · C ${p.carbs}g · F ${p.fat}g` }}
            already={loggedToday.has(norm(p.name))}
            onAdd={(m) =>
              logSnack(
                {
                  name: p.name,
                  calories: Math.min(5000, Math.max(1, scaleBy(p.calories, m))),
                  protein: scaleBy(p.protein, m),
                  carbs: scaleBy(p.carbs, m),
                  fat: scaleBy(p.fat, m),
                },
                today,
                "manual",
              )
            }
          />
        ))}
      </div>
    </section>
  );
}
