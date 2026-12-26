import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { rowToSnack, type SnackRow } from "./db";
import type { Snack } from "../types";
import { getLang, t, tx } from "../i18n";

export type Estimate = {
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  basis?: string;
};

/** Calls an Edge Function and turns any failure into a readable message. */
async function call<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(tx(detail?.error ?? "Something went wrong. Try again."));
    }
    throw new Error(t("Couldn't reach the server. Check your connection."));
  }
  return data as T;
}

export const estimateSnack = (input: {
  description?: string;
  image?: { media_type: string; data: string };
  /** The photo is a nutrition label to read, not food to estimate. */
  label?: boolean;
}) => call<Estimate>("estimate-snack", { ...input, lang: getLang() });

export const lookupBarcode = (barcode: string) => call<Estimate>("barcode-lookup", { barcode });

/** Shrinks a photo to a JPEG that is fast to upload, and returns it as base64. */
export async function prepareImage(file: File, maxSide = 1024): Promise<{ media_type: string; data: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { media_type: "image/jpeg", data: dataUrl.slice(dataUrl.indexOf(",") + 1) };
}

/**
 * The person's recent log (newest first), used to rank "usual snacks". Row-level security limits it to
 * their own rows; capped so it stays one small request.
 */
export async function fetchRecentLogs(days = 120, limit = 600): Promise<Snack[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("snack_logs")
    .select("*")
    .gte("logged_at", since)
    .order("logged_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data as SnackRow[]).map(rowToSnack);
}

export type Insights = {
  goal: number;
  weekCalories: number;
  weekDaysLogged: number;
  daysOnGoal: number;
  historyDaysLogged: number;
  historyAvgCalories: number;
  history: { day: string; calories: number }[];
};

/** Weekly and history numbers, computed in Postgres (see insights_overview). */
export async function fetchInsights(rangeDays: number, today: string): Promise<Insights> {
  const { data, error } = await supabase.rpc("insights_overview", { p_range_days: rangeDays, p_today: today });
  if (error || !data) throw new Error(error?.message ?? "No data");
  return {
    goal: data.goal,
    weekCalories: data.week_calories,
    weekDaysLogged: data.week_days_logged,
    daysOnGoal: data.days_on_goal,
    historyDaysLogged: data.history_days_logged,
    historyAvgCalories: data.history_avg_calories,
    history: data.history,
  };
}

export type FoodRow = {
  id: number;
  food_id: string;
  name: string;
  food_type: string;
  category: string | null;
  cuisine: string | null;
  region: string | null;
  review_status: "ai_generated" | "needs_review" | "verified";
  /** Per 100 g. Any of these can be null when the source did not report it. */
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  portions: { description: string; grams: number }[];
  score: number;
};

/** Fuzzy search of the food database (see search_foods in the migrations). */
export async function searchFoods(q: string, limit = 15): Promise<FoodRow[]> {
  const { data, error } = await supabase.rpc("search_foods", { q, lim: limit });
  if (error) throw new Error(error.message);
  return (data ?? []) as FoodRow[];
}

export type ProductHit = {
  key: string;
  name: string;
  brand: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  /** "per serving (30 g)" or "per 100 g" */
  basis: string;
};

/** Packaged products by name or brand, from Open Food Facts (free, via an Edge Function). */
export async function searchProducts(q: string): Promise<ProductHit[]> {
  return (await call<{ items: ProductHit[] }>("search-products", { q })).items ?? [];
}
