/** Wording that arrives in English from the food database and the server functions. */
import { getLang, t } from "./index";

const UNITS: Record<string, string> = {
  cup: "كوب",
  tbsp: "ملعقة كبيرة",
  tablespoon: "ملعقة كبيرة",
  tsp: "ملعقة صغيرة",
  teaspoon: "ملعقة صغيرة",
  slice: "شريحة",
  piece: "قطعة",
  serving: "حصة",
  medium: "حبة متوسطة",
  large: "حبة كبيرة",
  small: "حبة صغيرة",
  bar: "لوح",
  cookie: "قطعة بسكويت",
  egg: "بيضة",
  oz: "أونصة",
};

/** "1 cup, mashed" reads "1 كوب" in Arabic. Wording we don't know is left as it is. */
export function portionLabel(description: string): string {
  if (description === "100 g") return t("100 g");
  if (getLang() !== "ar") return description;
  const m = description.match(/^\s*([\d./]+)?\s*([a-z]+?)s?\b/i);
  const unit = m && UNITS[m[2].toLowerCase()];
  return unit ? `${m[1] ?? "1"} ${unit}` : description;
}

/** What the calories of a product or estimate are measured against. */
export function basisLabel(basis: string): string {
  if (basis === "per 100 g") return t("per 100 g");
  if (basis === "per serving") return t("per serving");
  const serving = basis.match(/^per serving \((.*)\)$/);
  if (serving) return t("per serving ({size})", { size: serving[1] });
  const usda = basis.match(/^(\d+) of (\d+) items? matched to USDA data$/);
  if (usda) return t("{hits} of {total} items matched to USDA data", { hits: usda[1], total: usda[2] });
  return basis;
}
