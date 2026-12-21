import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { Field, Sheet } from "./ui";
import { Scanner } from "./Scanner";
import { GuestLock } from "./GuestLock";
import { PickRow, QuickRow, SERVINGS, servingLabel, type RowItem } from "./QuickAdd";
import { SnackForm, type SnackDraft } from "./SnackForm";
import { ideas } from "../data";
import { useStore } from "../store";
import {
  estimateSnack,
  fetchRecentLogs,
  lookupBarcode,
  prepareImage,
  searchFoods,
  searchProducts,
  type Estimate,
  type FoodRow,
  type ProductHit,
} from "../lib/api";
import { dayKey } from "../lib/dates";
import { buildQuickItems, norm, quickMeta, scaleBy } from "../lib/history";
import { popularStarters } from "../lib/suggest";
import type { Snack, SnackSource } from "../types";

type Step = "home" | "manual" | "barcode" | "food";

const reason = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const clampKcal = (n: number) => Math.min(5000, Math.max(1, Math.round(n)));
const COLLAPSED = 4;
const EXPANDED = 30;

const scaledDraft = (b: Partial<SnackDraft>, m: number): Partial<SnackDraft> =>
  m === 1
    ? b
    : {
        name: b.name,
        calories: b.calories ? clampKcal(b.calories * m) : b.calories,
        protein: scaleBy(b.protein ?? 0, m),
        carbs: scaleBy(b.carbs ?? 0, m),
        fat: scaleBy(b.fat ?? 0, m),
      };

/** The most natural single portion of a food (a medium banana, a slice, a serving) rather than "1 cup mashed". */
const naturalPortion = (f: FoodRow) =>
  f.portions.find((p) => /\b(medium|serving|slice|piece|each|bar|cookie|egg)\b/i.test(p.description)) ??
  f.portions[0] ??
  { description: "100 g", grams: 100 };

export function AddSheet({
  day,
  onClose,
}: {
  day: Date;
  onClose: () => void;
}) {
  const { logSnack, saveLibrarySnack, library, snacks, showToast, guest } = useStore();
  const [step, setStep] = useState<Step>("home");
  const [photo, setPhoto] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<SnackDraft> | undefined>();
  const [basis, setBasis] = useState("");
  const [mult, setMult] = useState(1);
  const [query, setQuery] = useState("");
  const [barcode, setBarcode] = useState("");
  const [source, setSource] = useState<SnackSource>("manual");
  const [estimating, setEstimating] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [foodsBusy, setFoodsBusy] = useState(false);
  const [products, setProducts] = useState<ProductHit[]>([]);
  const [productsBusy, setProductsBusy] = useState(false);
  const [picked, setPicked] = useState<FoodRow | null>(null);
  const [unit, setUnit] = useState(100); // grams in the chosen portion
  const [qty, setQty] = useState(1);
  const [grams, setGrams] = useState("100");
  const [history, setHistory] = useState<Snack[]>([]);
  const [historyBusy, setHistoryBusy] = useState(!guest);
  const [showAll, setShowAll] = useState(false);
  const [moreResults, setMoreResults] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const logged = useRef(false); // stops a double tap from logging the same snack twice

  const searching = query.trim().length > 0;
  // "250", "250 kcal" or "250 cal granola bar" means "just log these calories".
  const numberEntry = useMemo(() => {
    const m = query.trim().match(/^(\d{1,4})\s*(kcal|cal|calories)?\s*(.*)$/i);
    if (!m) return null;
    const kcal = parseInt(m[1], 10);
    if (kcal < 1 || kcal > 5000 || (!m[2] && m[3])) return null;
    return { kcal, name: m[3].trim() };
  }, [query]);

  const log = (s: SnackDraft, saveToLibrary = false, from: SnackSource = source) => {
    if (logged.current) return;
    logged.current = true;
    logSnack({ ...s, name: s.name.slice(0, 80) }, day, from);
    if (saveToLibrary) saveLibrarySnack(s);
    onClose();
  };

  const goHome = () => {
    setStep("home");
    setSource("manual");
    setPhoto(null);
    setMult(1);
    setBasis("");
  };

  // ───────── history → "usual snacks" ─────────
  useEffect(() => {
    if (guest) return;
    let cancelled = false;
    fetchRecentLogs()
      .then((rows) => !cancelled && setHistory(rows))
      .catch(() => undefined) // falls back to what is already on screen
      .finally(() => !cancelled && setHistoryBusy(false));
    return () => {
      cancelled = true;
    };
  }, [guest]);

  const quickItems = useMemo(() => {
    const byId = new Map<string, Snack>();
    for (const s of history) byId.set(s.id, s);
    for (const s of snacks) byId.set(s.id, s); // newest in-memory version wins
    return buildQuickItems([...byId.values()], library);
  }, [history, snacks, library]);

  const loggedToday = useMemo(() => {
    const key = dayKey(day);
    return new Set(snacks.filter((s) => s.on === key).map((s) => norm(s.name)));
  }, [snacks, day]);

  const toRow = (i: (typeof quickItems)[number]): RowItem => ({ ...i, meta: quickMeta(i) });
  const visible = quickItems.slice(0, showAll ? EXPANDED : COLLAPSED);

  const addRow = (item: RowItem, m: number, from: SnackSource = "manual") =>
    log(
      {
        name: item.name,
        calories: clampKcal(item.calories * m),
        protein: scaleBy(item.protein, m),
        carbs: scaleBy(item.carbs, m),
        fat: scaleBy(item.fat, m),
      },
      false,
      from,
    );

  // ───────── AI and barcode ─────────
  // Results only prefill an editable form; nothing is saved until the person confirms.
  const prefill = (e: Estimate, from: SnackSource) => {
    setDraft({ name: e.name, calories: e.calories, protein: e.protein_g, carbs: e.carbs_g, fat: e.fat_g });
    setBasis(e.basis ?? "");
    setMult(1);
    setSource(from);
    setStep("manual");
  };

  const onPhoto = async (file?: File) => {
    if (!file) return;
    setPhoto(URL.createObjectURL(file));
    setDraft({});
    setSource("photo");
    setStep("manual");
    setEstimating(true);
    try {
      const image = await prepareImage(file);
      prefill(await estimateSnack({ image, description: query.trim() || undefined }), "photo");
    } catch (e) {
      setSource("manual");
      showToast(`${reason(e)} You can enter it yourself.`);
    } finally {
      setEstimating(false);
    }
  };

  const estimateFromText = async () => {
    setEstimating(true);
    try {
      prefill(await estimateSnack({ description: query.trim() }), "text");
    } catch (e) {
      showToast(reason(e));
    } finally {
      setEstimating(false);
    }
  };

  const failedCode = useRef("");

  const lookUp = async (code: string = barcode) => {
    setEstimating(true);
    try {
      prefill(await lookupBarcode(code), "barcode");
    } catch (e) {
      showToast(reason(e));
      failedCode.current = code;
      setScanKey((k) => k + 1); // restart the scanner so another code can be tried
    } finally {
      setEstimating(false);
    }
  };

  // ───────── search ─────────
  const words = norm(query).split(" ").filter(Boolean);
  const matches = (name: string) => {
    const n = norm(name);
    return words.every((w) => n.includes(w));
  };
  const localResults = useMemo<RowItem[]>(() => {
    if (!words.length) return [];
    const mine = quickItems.filter((i) => matches(i.name)).slice(0, 6).map(toRow);
    const seen = new Set(mine.map((m) => norm(m.name)));
    const fromIdeas: RowItem[] = ideas
      .filter((i) => matches(i.name) && !seen.has(norm(i.name)))
      .slice(0, 4)
      .map((i) => ({
        key: i.id,
        name: i.name,
        calories: i.calories,
        protein: i.protein,
        carbs: i.carbs,
        fat: i.fat,
        meta: "Snack idea",
      }));
    return [...mine, ...fromIdeas];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, quickItems]);

  // Food database, as the person types (debounced).
  useEffect(() => {
    const term = query.trim();
    if (guest || term.length < 2 || /^\d+$/.test(term)) {
      setFoods([]);
      setFoodsBusy(false);
      return;
    }
    let cancelled = false;
    setFoodsBusy(true);
    const t = window.setTimeout(() => {
      searchFoods(term, 8)
        .then((rows) => !cancelled && setFoods(rows))
        .catch(() => !cancelled && setFoods([]))
        .finally(() => !cancelled && setFoodsBusy(false));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, guest]);

  // Brand and packaged-product search (Open Food Facts). Skipped for long descriptions, which go to AI.
  useEffect(() => {
    const term = query.trim();
    if (guest || term.length < 3 || /^\d+/.test(term) || term.split(/\s+/).length > 4) {
      setProducts([]);
      setProductsBusy(false);
      return;
    }
    let cancelled = false;
    setProductsBusy(true);
    const t = window.setTimeout(() => {
      searchProducts(term)
        .then((rows) => !cancelled && setProducts(rows))
        .catch(() => !cancelled && setProducts([]))
        .finally(() => !cancelled && setProductsBusy(false));
    }, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query, guest]);

  // The database search is fuzzy (it forgives typos), so keep only rows that really contain what was typed.
  const relevantFoods = foods.filter((f) => {
    const n = norm(f.name);
    return words.some((w) => n.includes(w.length > 4 ? w.slice(0, -1) : w));
  });
  const busy = foodsBusy || productsBusy;
  const hasResults = localResults.length + products.length + relevantFoods.length > 0;

  // Keep the list short: your own foods first, then the best database matches, then brands to fill the
  // rest. Anything beyond five sits behind "Show more", so the list doesn't jump around while typing.
  const typed = norm(query);
  const orderedFoods = [...relevantFoods].sort(
    (x, y) => Number(norm(y.name).startsWith(typed)) - Number(norm(x.name).startsWith(typed)),
  );
  const LIMIT = 5;
  const shownLocal = moreResults ? localResults : localResults.slice(0, 2);
  const shownFoods = moreResults ? orderedFoods : orderedFoods.slice(0, Math.max(0, LIMIT - shownLocal.length));
  const shownProducts = moreResults
    ? products
    : products.slice(0, Math.max(0, LIMIT - shownLocal.length - shownFoods.length));
  const hiddenCount =
    localResults.length + orderedFoods.length + products.length -
    (shownLocal.length + shownFoods.length + shownProducts.length);

  useEffect(() => setMoreResults(false), [query]);

  const choosePortion = (gr: number) => {
    setUnit(gr);
    setQty(1);
    setGrams(String(gr));
  };
  const changeQty = (q: number) => {
    const next = Math.min(20, Math.max(1, q));
    setQty(next);
    setGrams(String(Math.round(unit * next * 10) / 10));
  };
  const chooseFood = (f: FoodRow) => {
    setPicked(f);
    choosePortion(naturalPortion(f).grams);
    setStep("food");
  };

  const g = Math.max(0, Math.min(5000, parseFloat(grams) || 0));
  const per = (v: number | null | undefined) => Math.round(((v ?? 0) * g) / 100);

  const aiFirst = words.length >= 3;
  const aiRow =
    !numberEntry && !guest && query.trim().length >= 3 && (aiFirst || (!hasResults && !busy)) ? (
      <button type="button" className="ai-row" disabled={estimating} onClick={estimateFromText}>
        <Sparkles size={18} />
        <span>
          <b>{estimating ? "Estimating…" : "Estimate with AI"}</b>
          <small>Describe what you ate. You’ll check the numbers before saving.</small>
        </span>
      </button>
    ) : null;
  const aiSource = source === "photo" || source === "text" || source === "barcode";
  const titles: Record<Step, string> = {
    food: "How much did you have?",
    home: "Add to your ritual.",
    manual: aiSource ? "Check this estimate." : "Add it yourself.",
    barcode: "Scan a barcode.",
  };

  return (
    <Sheet eyebrow="Log snack" title={titles[step]} onClose={onClose} floating>
      {step !== "home" && (
        <button className="back-link" onClick={step === "food" ? () => setStep("home") : goHome}>
          <ArrowLeft size={18} /> Back
        </button>
      )}

      {step === "home" && (
        <div className="add-home">
          {/* One bar for everything: search, calories, AI description, photo, barcode */}
          <div className="search search-add">
            <Search size={20} />
            <input
              className="input"
              placeholder="Search, or type calories"
              aria-label="Search foods, type calories, or describe what you ate"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              enterKeyHint="search"
            />
            {searching ? (
              <button type="button" className="bar-btn" aria-label="Clear" onClick={() => setQuery("")}>
                <X size={18} />
              </button>
            ) : (
              !guest && (
                <div className="bar-icons">
                  <button type="button" className="bar-btn" aria-label="Estimate from a photo" onClick={() => photoInput.current?.click()}>
                    <Camera size={20} />
                  </button>
                  <button type="button" className="bar-btn" aria-label="Scan a barcode" onClick={() => setStep("barcode")}>
                    <ScanBarcode size={20} />
                  </button>
                </div>
              )
            )}
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                void onPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          {searching ? (
            <div className="search-results" aria-live="polite">
              {aiFirst && aiRow}

              {numberEntry ? (
                <div className="qa-list">
                  <div className="qa-item">
                    <div className="qa-row">
                      <div className="qa-main">
                        <b>{numberEntry.name || "Snack"}</b>
                        <small>
                          Calories only ·{" "}
                          <button
                            type="button"
                            className="inline-link"
                            onClick={() => {
                              setDraft({ name: numberEntry.name, calories: numberEntry.kcal });
                              setSource("manual");
                              setMult(1);
                              setStep("manual");
                            }}
                          >
                            add details
                          </button>
                        </small>
                      </div>
                      <div className="qa-kcal">
                        <b>{numberEntry.kcal}</b>
                        <small>kcal</small>
                      </div>
                      <button
                        type="button"
                        className="qa-add"
                        onClick={() =>
                          log(
                            { name: numberEntry.name || "Snack", calories: numberEntry.kcal, protein: 0, carbs: 0, fat: 0 },
                            false,
                            "manual",
                          )
                        }
                      >
                        <Plus size={16} strokeWidth={2.5} /> Add
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {hasResults && (
                    <div className="qa-list compact">
                      {shownLocal.map((r) => (
                        <QuickRow key={r.key} item={r} already={loggedToday.has(norm(r.name))} onAdd={(m) => addRow(r, m)} />
                      ))}
                      {shownFoods.map((f) => {
                        const p = naturalPortion(f);
                        return (
                          <PickRow
                            key={f.id}
                            name={f.name}
                            note={`${p.description} · ${Math.round(p.grams)} g${f.review_status === "verified" ? "" : " · estimated"}`}
                            kcal={Math.round(((f.kcal ?? 0) * p.grams) / 100)}
                            onPick={() => chooseFood(f)}
                          />
                        );
                      })}
                      {shownProducts.map((p) => (
                        <PickRow
                          key={p.key}
                          name={p.name}
                          note={`${p.brand ? `${p.brand} · ` : ""}${p.basis}`}
                          kcal={p.calories}
                          onPick={() =>
                            prefill(
                              {
                                name: p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? `${p.brand} ${p.name}` : p.name,
                                calories: p.calories,
                                protein_g: p.protein_g,
                                carbs_g: p.carbs_g,
                                fat_g: p.fat_g,
                                basis: p.basis,
                              },
                              "barcode",
                            )
                          }
                        />
                      ))}
                    </div>
                  )}
                  {hiddenCount > 0 && (
                    <button type="button" className="more-btn" onClick={() => setMoreResults(true)}>
                      Show {hiddenCount} more
                    </button>
                  )}
                  {busy && !hasResults && <p className="fine">Searching…</p>}
                  {guest && query.trim().length >= 2 && <GuestLock what="food and brand search and AI estimates" />}
                  {!aiFirst && aiRow}
                </>
              )}
            </div>
          ) : (
            <>
              <section aria-label="Your usual snacks">
                <div className="sec-head">
                  <h2>Your usual snacks</h2>
                  {quickItems.length > COLLAPSED && (
                    <button type="button" className="link" onClick={() => setShowAll((x) => !x)}>
                      {showAll ? "Show less" : `See all (${Math.min(quickItems.length, EXPANDED)})`}
                    </button>
                  )}
                </div>
                {visible.length > 0 ? (
                  <div className="qa-list">
                    {visible.map((i) => (
                      <QuickRow key={i.key} item={toRow(i)} already={loggedToday.has(i.key)} onAdd={(m) => addRow(i, m)} />
                    ))}
                  </div>
                ) : historyBusy ? (
                  <p className="qa-empty" role="status">
                    Loading your usual snacks…
                  </p>
                ) : (
                  <div className="qa-empty">
                    <p>
                      <b>Nothing here yet.</b> The snacks you log most will appear here for one-tap adding. To start, try
                      one of these.
                    </p>
                    <div className="qa-list">
                      {popularStarters().map((s) => (
                        <QuickRow key={s.key} item={{ ...s, meta: "Popular starter" }} onAdd={(m) => addRow({ ...s }, m)} />
                      ))}
                    </div>
                  </div>
                )}
              </section>

            </>
          )}
        </div>
      )}

      {step === "manual" && (
        <>
          {photo && <img className="photo-preview" src={photo} alt="Your snack" />}
          {estimating ? (
            <p className="sub" role="status" style={{ marginTop: 0 }}>
              Estimating from your photo…
            </p>
          ) : (
            <>
              {aiSource && (
                <div className="ai-note" role="note">
                  <b>{source === "barcode" ? "From the product database." : "AI estimate."}</b>{" "}
                  {source === "barcode"
                    ? "Check the serving size on the pack, then adjust if you had more or less."
                    : source === "photo"
                      ? "Portions are hard to judge from a photo, so please check the numbers."
                      : "Check the numbers and portions before you save."}
                  {source !== "barcode" && " What you typed or photographed is sent to Google\u2019s Gemini AI to work this out."}
                  {basis && <span className="basis">{basis}</span>}
                </div>
              )}
              {aiSource && (
                <div className="serving-row" role="group" aria-label="Servings">
                  <span className="label">Servings</span>
                  <div className="pills flat">
                    {SERVINGS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`tag-btn${m === mult ? " on" : ""}`}
                        onClick={() => setMult(m)}
                      >
                        {servingLabel(m)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <SnackForm
                key={`${draft?.name ?? "blank"}|${mult}`}
                initial={draft && scaledDraft(draft, mult)}
                submitLabel={aiSource ? "Save estimate" : "Log snack"}
                offerSave
                onSubmit={(s, save) => log(s, save)}
              />
            </>
          )}
        </>
      )}

      {step === "barcode" && (
        <form
          className="stack gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (barcode.length >= 8 && !estimating) void lookUp();
          }}
        >
          <Scanner
            key={scanKey}
            skip={failedCode.current}
            paused={estimating}
            onDetect={(code) => {
              setBarcode(code);
              void lookUp(code);
            }}
          />
          <p className="sub" style={{ marginTop: 0 }}>
            Or type the number printed under the barcode.
          </p>
          <Field label="Barcode">
            <input
              className="input"
              inputMode="numeric"
              placeholder="e.g. 5000159407236"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value.replace(/\D/g, "").slice(0, 14))}
              autoFocus
            />
          </Field>
          <button className="btn primary" disabled={barcode.length < 8 || estimating}>
            {estimating ? "Looking up…" : "Look up"}
          </button>
        </form>
      )}

      {step === "food" && picked && (
        <>
          <p className="sub" style={{ marginTop: 0 }}>
            <b>{picked.name}</b>
            {picked.review_status !== "verified" && " (estimated values, not yet verified)"}
          </p>
          <div className="pills flat" style={{ margin: "12px 0" }}>
            {[...picked.portions.slice(0, 6), { description: "100 g", grams: 100 }].map((p) => (
              <button
                key={p.description}
                type="button"
                className={`tag-btn${unit === p.grams ? " on" : ""}`}
                onClick={() => choosePortion(p.grams)}
              >
                {p.description} · {Math.round(p.grams)} g
              </button>
            ))}
          </div>
          <div className="food-amount">
            <Field label="Quantity">
              <div className="stepper">
                <button type="button" aria-label="Less" disabled={qty <= 1} onClick={() => changeQty(qty - 1)}>
                  <Minus size={18} />
                </button>
                <b>{qty}</b>
                <button type="button" aria-label="More" onClick={() => changeQty(qty + 1)}>
                  <Plus size={18} />
                </button>
              </div>
            </Field>
            <Field label="Total grams">
              <input
                className="input"
                inputMode="decimal"
                value={grams}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.]/g, "");
                  setGrams(v);
                  setUnit(parseFloat(v) || 0);
                  setQty(1);
                }}
                style={{ height: 52 }}
              />
            </Field>
          </div>
          <div className="detail-macros" style={{ marginTop: 16 }}>
            <div>
              <span className="label">Kcal</span>
              <b>{per(picked.kcal)}</b>
            </div>
            <div>
              <span className="label">Protein</span>
              <b>{per(picked.protein_g)}g</b>
            </div>
            <div>
              <span className="label">Carbs</span>
              <b>{per(picked.carbs_g)}g</b>
            </div>
            <div>
              <span className="label">Fats</span>
              <b>{per(picked.fat_g)}g</b>
            </div>
          </div>
          <button
            className="btn primary"
            style={{ marginTop: 20 }}
            disabled={g <= 0 || per(picked.kcal) < 1}
            onClick={() =>
              log(
                {
                  name: `${picked.name} (${Math.round(g)} g)`,
                  calories: clampKcal(per(picked.kcal)),
                  protein: per(picked.protein_g),
                  carbs: per(picked.carbs_g),
                  fat: per(picked.fat_g),
                },
                false,
                "manual",
              )
            }
          >
            Log this
          </button>
        </>
      )}
    </Sheet>
  );
}
