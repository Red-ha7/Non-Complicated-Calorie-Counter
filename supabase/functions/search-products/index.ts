// Searches packaged products by name or brand using Open Food Facts (free, no API key).
import { allowed, allowedGlobal, getUser, json, serve } from "./common.ts";

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const user = await getUser(req);
  if (!user) return json({ error: "Please sign in again." }, 401);

  // 120 searches per user per hour.
  if (!(await allowed(user.id, "search-products", 120, 3600))) {
    return json({ error: "Too many searches. Try again in a bit." }, 429, { "Retry-After": "300" });
  }

  if (!(await allowedGlobal("search-products", 8000, 86400))) {
    return json({ error: "Busy right now. Try again later." }, 503, { "Retry-After": "3600" });
  }

  let q = "";
  try {
    q = String((await req.json()).q ?? "").trim().slice(0, 60);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (q.length < 3) return json({ items: [] });

  try {
    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", q);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "12");
    url.searchParams.set("fields", "code,product_name,brands,nutriments,serving_size");
    const res = await fetch(url, {
      headers: { "User-Agent": "NC3-SnackTracker/1.0 (edge-function)" },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return json({ error: "Product search is unavailable right now." }, 502);
    const data = await res.json();

    const items = [];
    for (const p of data?.products ?? []) {
      const n = p.nutriments ?? {};
      const title = String(p.product_name ?? "").trim();
      if (!title) continue;
      // Prefer per-serving values when the product lists a serving; otherwise per 100 g.
      const perServing = num(n["energy-kcal_serving"]) !== null && !!p.serving_size;
      const suffix = perServing ? "_serving" : "_100g";
      const calories = num(n[`energy-kcal${suffix}`]);
      if (calories === null || calories < 1) continue;
      const brand = String(p.brands ?? "").split(",")[0].trim();
      items.push({
        key: String(p.code ?? `${brand}-${title}`),
        name: title.slice(0, 80),
        brand: brand.slice(0, 40),
        calories: Math.min(5000, Math.round(calories)),
        protein_g: Math.min(1000, Math.round(num(n[`proteins${suffix}`]) ?? 0)),
        carbs_g: Math.min(1000, Math.round(num(n[`carbohydrates${suffix}`]) ?? 0)),
        fat_g: Math.min(1000, Math.round(num(n[`fat${suffix}`]) ?? 0)),
        basis: perServing ? `per serving (${String(p.serving_size).slice(0, 20)})` : "per 100 g",
      });
      if (items.length >= 8) break;
    }
    return json({ items });
  } catch (e) {
    console.error("search-products failed", e instanceof Error ? e.message : e);
    return json({ error: "Product search is unavailable right now." }, 502);
  }
});
