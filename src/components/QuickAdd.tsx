import { useState } from "react";
import { Plus } from "lucide-react";
import { scaleBy } from "../lib/history";
import type { Macros } from "../types";

export type RowItem = Macros & { key: string; name: string; calories: number; meta?: string };

export const SERVINGS = [0.5, 1, 1.5, 2] as const;
export const servingLabel = (m: number) => (m === 0.5 ? "½×" : m === 1.5 ? "1½×" : `${m}×`);

/** A snack with a one-tap Add. Tapping the name opens a serving picker; the original numbers stay the default. */
export function QuickRow({
  item,
  already,
  onAdd,
}: {
  item: RowItem;
  /** Logged today already: shown as a hint so nobody adds it twice by accident. */
  already?: boolean;
  onAdd: (multiplier: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mult, setMult] = useState(1);
  const kcal = Math.max(1, scaleBy(item.calories, mult));
  // "last today" would repeat "Logged today", so the hint keeps just the count.
  const detail = already ? item.meta?.replace(/ · last .*$/, "") : item.meta;
  const hint = [already ? "Logged today" : null, detail].filter(Boolean).join(" · ");

  return (
    <div className="qa-item">
      <div className="qa-row">
        <button
          type="button"
          className="qa-main qa-tap"
          aria-expanded={open}
          aria-label={`${item.name}: change serving size`}
          onClick={() => setOpen((o) => !o)}
        >
          <b>{item.name}</b>
          {hint && <small>{hint}</small>}
        </button>
        <div className="qa-kcal">
          <b>{kcal}</b>
          <small>kcal</small>
        </div>
        <button type="button" className="qa-add" aria-label={`Add ${item.name}, ${kcal} calories`} onClick={() => onAdd(mult)}>
          <Plus size={16} strokeWidth={2.5} /> Add
        </button>
      </div>
      {open && (
        <div className="qa-chips" role="group" aria-label="Serving size">
          {SERVINGS.map((m) => (
            <button key={m} type="button" className={`tag-btn${m === mult ? " on" : ""}`} onClick={() => setMult(m)}>
              {servingLabel(m)} · {Math.max(1, scaleBy(item.calories, m))}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A result that needs one more step (a serving or a check) before it is logged. Tapping anywhere on it opens that step. */
export function PickRow({
  name,
  note,
  kcal,
  onPick,
}: {
  name: string;
  note?: string;
  kcal: number;
  onPick: () => void;
}) {
  return (
    <div className="qa-item">
      <div className="qa-row">
        <button type="button" className="qa-main qa-tap" onClick={onPick}>
          <b>{name}</b>
          {note && <small>{note}</small>}
        </button>
        <div className="qa-kcal">
          <b>{kcal}</b>
          <small>kcal</small>
        </div>
        <button type="button" className="qa-add" aria-label={`Add ${name}`} onClick={onPick}>
          <Plus size={16} strokeWidth={2.5} /> Add
        </button>
      </div>
    </div>
  );
}
