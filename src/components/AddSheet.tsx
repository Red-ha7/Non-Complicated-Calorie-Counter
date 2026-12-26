import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookHeart,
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
import { isValidBarcode } from "../lib/barcode";
import { buildQuickItems, norm, quickMeta, scaleBy, USUAL_MIN } from "../lib/history";
import { popularStarters } from "../lib/suggest";
import type { Snack, SnackSource } from "../types";
import { ltr, t, useLang } from "../i18n";
import { foodSearchTerm } from "../i18n/foods";
import { ideas, localizedIdeas } from "../i18n/ideas";
import { basisLabel, portionLabel } from "../i18n/labels";
import { foldArabic, latinDigits, numeric } from "../i18n/text";

type Step = "home" | "manual" | "barcode" | "food";

const reason = (e: unknown) => (e instanceof Error ? e.message : t("Something went wrong."));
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
  onOpenLibrary,
}: {
  day: Date;
  onClose: () => void;
  onOpenLibrary: () => void;
}) {
  const { logSnack, saveLibrarySnack, library, snacks, showToast, guest } = useStore();
  const lang = useLang();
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
  const photoInput = useRef<HTMLInputElement>(null);
  const labelInput = useRef<HTMLInputElement>(null);
  const [missed, setMissed] = useState(false); // a barcode lookup failed, so offer the label instead
  const [fromLabel, setFromLabel] = useState(false);
  const logged = useRef(false); // stops a double tap from logging the same snack twice

  const searching = query.trim().length > 0;
  // "250", "250 kcal" or "250 cal granola bar" means "just log these calories".
  const numberEntry = useMemo(() => {
    const m = latinDigits(query.trim()).match(/^(\d{1,4})\s*(kcal|cal|calories|سعرة|سعره|سعرات|كالوري)?\s*(.*)$/i);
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
    setMissed(false);
    setFromLabel(false);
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
  // Once is not a habit. Search still finds everything; only this list is filtered.
  const usual = quickItems.filter((i) => i.weekCount >= USUAL_MIN);
  const visible = usual.slice(0, showAll ? EXPANDED : COLLAPSED);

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

  const onPhoto = async (file?: File, label = false) => {
    if (!file) return;
    setFromLabel(label);
    setPhoto(URL.createObjectURL(file));
    setDraft({});
    setSource("photo");
    setStep("manual");
    setEstimating(true);
    try {
      // Small print on a label needs more pixels than a picture of food.
      const image = await prepareImage(file, label ? 1600 : 1024);
      prefill(await estimateSnack({ image, label, description: label ? undefined : query.trim() || undefined }), "photo");
    } catch (e) {
      setSource("manual");
      showToast(t("{error} You can enter it yourself.", { error: reason(e) }));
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
    setMissed(false);
    setFromLabel(false);
    try {
      prefill(await lookupBarcode(code), "barcode");
    } catch (e) {
      showToast(reason(e));
      setMissed(true);
      failedCode.current = code;
      setScanKey((k) => k + 1); // restart the scanner so another code can be tried
    } finally {
      setEstimating(false);
    }
  };

  // ───────── search ─────────
  const fold = (s: string) => foldArabic(norm(s));
  const words = fold(query).split(" ").filter(Boolean);
  const matches = (name: string) => {
    const n = fold(name);
    return words.every((w) => n.includes(w));
  };
  // The food database is in English, so an Arabic search is translated first.
  const foodTerm = foodSearchTerm(query.trim());
  const foodWords = norm(foodTerm).split(" ").filter(Boolean);
  const localResults = useMemo<RowItem[]>(() => {
    if (!words.length) return [];
    const mine = quickItems.filter((i) => matches(i.name)).slice(0, 6).map(toRow);
    const seen = new Set(mine.map((m) => norm(m.name)));
    const fromIdeas: RowItem[] = localizedIdeas()
      // Either language finds an idea, whichever one is on screen.
      .filter((i, n) => (matches(i.name) || matches(ideas[n].name)) && !seen.has(norm(i.name)))
      .slice(0, 4)
      .map((i) => ({
        key: i.id,
        name: i.name,
        calories: i.calories,
        protein: i.protein,
        carbs: i.carbs,
        fat: i.fat,
        meta: t("Snack idea"),
      }));
    return [...mine, ...fromIdeas];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, quickItems, lang]);

  // Food database, as the person types (debounced).
  useEffect(() => {
    const term = foodTerm;
    if (guest || term.length < 2 || /^\d+$/.test(latinDigits(term))) {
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
  }, [foodTerm, guest]);

  // Brand and packaged-product search (Open Food Facts). Skipped for long descriptions, which go to AI.
  useEffect(() => {
    const term = query.trim();
    if (guest || term.length < 3 || /^\d+/.test(latinDigits(term)) || term.split(/\s+/).length > 4) {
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
    return foodWords.some((w) => n.includes(w.length > 4 ? w.slice(0, -1) : w));
  });
  const busy = foodsBusy || productsBusy;
  const hasResults = localResults.length + products.length + relevantFoods.length > 0;

  // Just two choices: your own foods and ideas first, then database names that start with what was typed,
  // then brands, then looser database matches. Everything else is what "Estimate with AI" is for.
  const typed = norm(foodTerm);
  const startsWithTyped = (f: FoodRow) => norm(f.name).startsWith(typed);
  const LIMIT = 2;
  const shownLocal = localResults.slice(0, LIMIT);
  const strongFoods = relevantFoods.filter(startsWithTyped).slice(0, LIMIT - shownLocal.length);
  const shownProducts = products.slice(0, LIMIT - shownLocal.length - strongFoods.length);
  const shownFoods = [
    ...strongFoods,
    ...relevantFoods
      .filter((f) => !startsWithTyped(f))
      .slice(0, LIMIT - shownLocal.length - strongFoods.length - shownProducts.length),
  ];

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

  const aiRow =
    !numberEntry && !guest && query.trim().length >= 2 ? (
      <button type="button" className="ai-row" disabled={estimating} onClick={estimateFromText}>
        <Sparkles size={18} />
        <span>
          <b>{estimating ? t("Estimating…") : t("Estimate with AI")}</b>
          <small>{t("Describe what you ate. You’ll check the numbers before saving.")}</small>
        </span>
      </button>
    ) : null;
  const aiSource = source === "photo" || source === "text" || source === "barcode";
  const titles: Record<Step, string> = {
    food: t("How much did you have?"),
    home: t("Add to your ritual."),
    manual: aiSource ? t("Check this estimate.") : t("Add it yourself."),
    barcode: t("Scan a barcode."),
  };

  return (
    <Sheet eyebrow={t("Log snack")} title={titles[step]} onClose={onClose} floating>
      {step !== "home" && (
        <button className="back-link" onClick={step === "food" ? () => setStep("home") : goHome}>
          <ArrowLeft size={18} /> {t("Back")}
        </button>
      )}

      {step === "home" && (
        <div className="add-home">
          {/* One bar for everything: search, calories, AI description, photo, barcode */}
          <div className="search search-add">
            <Search size={20} />
            <input
              className="input"
              placeholder={t("Search, or type calories")}
              aria-label={t("Search foods, type calories, or describe what you ate")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              enterKeyHint="search"
            />
            {searching ? (
              <button type="button" className="bar-btn" aria-label={t("Clear")} onClick={() => setQuery("")}>
                <X size={18} />
              </button>
            ) : (
              !guest && (
                <div className="bar-icons">
                  <button type="button" className="bar-btn" aria-label={t("Estimate from a photo")} onClick={() => photoInput.current?.click()}>
                    <Camera size={20} />
                  </button>
                  <button type="button" className="bar-btn" aria-label={t("Scan a barcode")} onClick={() => setStep("barcode")}>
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
              {numberEntry ? (
                <div className="qa-list">
                  <div className="qa-item">
                    <div className="qa-row">
                      <div className="qa-main">
                        <b><bdi>{numberEntry.name || t("Snack")}</bdi></b>
                        <small>
                          {t("Calories only")} ·{" "}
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
                            {t("add details")}
                          </button>
                        </small>
                      </div>
                      <div className="qa-kcal">
                        <b>{numberEntry.kcal}</b>
                        <small>{t("kcal")}</small>
                      </div>
                      <button
                        type="button"
                        className="qa-add"
                        onClick={() =>
                          log(
                            { name: numberEntry.name || t("Snack"), calories: numberEntry.kcal, protein: 0, carbs: 0, fat: 0 },
                            false,
                            "manual",
                          )
                        }
                      >
                        <Plus size={16} strokeWidth={2.5} /> {t("Add")}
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
                            note={`${portionLabel(p.description)} · ${Math.round(p.grams)} ${t("g")}${f.review_status === "verified" ? "" : ` · ${t("estimated")}`}`}
                            kcal={Math.round(((f.kcal ?? 0) * p.grams) / 100)}
                            onPick={() => chooseFood(f)}
                          />
                        );
                      })}
                      {shownProducts.map((p) => (
                        <PickRow
                          key={p.key}
                          name={p.name}
                          note={`${p.brand ? `${p.brand} · ` : ""}${basisLabel(p.basis)}`}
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
                  {busy && !hasResults && <p className="fine">{t("Searching…")}</p>}
                  {guest && query.trim().length >= 2 && <GuestLock what="search" />}
                  {aiRow}
                </>
              )}
            </div>
          ) : (
            <>
              <section aria-label={t("Your usual snacks")}>
                <div className="sec-head">
                  <h2>{t("Your usual snacks")}</h2>
                  {usual.length > COLLAPSED && (
                    <button type="button" className="link" onClick={() => setShowAll((x) => !x)}>
                      {showAll ? t("Show less") : t("See all ({n})", { n: Math.min(usual.length, EXPANDED) })}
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
                    {t("Loading your usual snacks…")}
                  </p>
                ) : (
                  <div className="qa-empty">
                    <p>
                      <b>{t("Nothing here yet.")}</b>{" "}
                      {t("Snacks you log twice in a week will appear here for one-tap adding. To start, try one of these.")}
                    </p>
                    <div className="qa-list">
                      {popularStarters().map((s) => (
                        <QuickRow key={s.key} item={{ ...s, meta: t("Popular starter") }} onAdd={(m) => addRow({ ...s }, m)} />
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Deliberately quiet: there when wanted, not another button competing for attention. */}
              <button type="button" className="saved-link" onClick={onOpenLibrary}>
                <BookHeart size={16} /> {t("Saved snacks")}
              </button>
            </>
          )}
        </div>
      )}

      {step === "manual" && (
        <>
          {photo && <img className="photo-preview" src={photo} alt={t("Your snack")} />}
          {estimating ? (
            <p className="sub" role="status" style={{ marginTop: 0 }}>
              {t("Estimating from your photo…")}
            </p>
          ) : (
            <>
              {aiSource && (
                <div className="ai-note" role="note">
                  <b>
                    {source === "barcode" ? t("From the product database.") : fromLabel ? t("Read from the label.") : t("AI estimate.")}
                  </b>{" "}
                  {fromLabel
                    ? t("Check the numbers against the pack, and change the servings if you had more or less.")
                    : source === "barcode"
                    ? t("Check the serving size on the pack, then adjust if you had more or less.")
                    : source === "photo"
                      ? t("Portions are hard to judge from a photo, so please check the numbers.")
                      : t("Check the numbers and portions before you save.")}
                  {source !== "barcode" && ` ${t("What you typed or photographed is sent to Google’s Gemini AI to work this out.")}`}
                  {basis && <span className="basis">{basisLabel(basis)}</span>}
                </div>
              )}
              {aiSource && (
                <div className="serving-row" role="group" aria-label={t("Servings")}>
                  <span className="label">{t("Servings")}</span>
                  <div className="pills flat">
                    {SERVINGS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`tag-btn${m === mult ? " on" : ""}`}
                        onClick={() => setMult(m)}
                      >
                        {ltr(servingLabel(m))}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <SnackForm
                key={`${draft?.name ?? "blank"}|${mult}`}
                initial={draft && scaledDraft(draft, mult)}
                submitLabel={aiSource ? t("Save estimate") : t("Log snack")}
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
            if (barcode.length < 8 || estimating) return;
            if (!isValidBarcode(barcode)) return showToast(t("That number doesn’t look right. Check the digits under the barcode."));
            void lookUp();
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
            {t("Or type the number printed under the barcode.")}
          </p>
          <Field label={t("Barcode")}>
            <input
              className="input"
              inputMode="numeric"
              placeholder={t("e.g. 5000159407236")}
              value={barcode}
              onChange={(e) => setBarcode(latinDigits(e.target.value).replace(/\D/g, "").slice(0, 14))}
              autoFocus
            />
          </Field>
          <button className="btn primary" disabled={barcode.length < 8 || estimating}>
            {estimating ? t("Looking up…") : t("Look up")}
          </button>
          {missed && !estimating && (
            <button type="button" className="btn outline" onClick={() => labelInput.current?.click()}>
              <Camera size={20} /> {t("Photograph the nutrition label")}
            </button>
          )}
          <input
            ref={labelInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              void onPhoto(e.target.files?.[0], true);
              e.target.value = "";
            }}
          />
        </form>
      )}

      {step === "food" && picked && (
        <>
          <p className="sub" style={{ marginTop: 0 }}>
            <b><bdi>{picked.name}</bdi></b>
            {picked.review_status !== "verified" && ` ${t("(estimated values, not yet verified)")}`}
          </p>
          <div className="pills flat" style={{ margin: "12px 0" }}>
            {[...picked.portions.slice(0, 6), { description: "100 g", grams: 100 }].map((p) => (
              <button
                key={p.description}
                type="button"
                className={`tag-btn${unit === p.grams ? " on" : ""}`}
                onClick={() => choosePortion(p.grams)}
              >
                {p.description === "100 g" ? t("100 g") : `${portionLabel(p.description)} · ${Math.round(p.grams)} ${t("g")}`}
              </button>
            ))}
          </div>
          <div className="food-amount">
            <Field label={t("Quantity")}>
              <div className="stepper">
                <button type="button" aria-label={t("Less")} disabled={qty <= 1} onClick={() => changeQty(qty - 1)}>
                  <Minus size={18} />
                </button>
                <b>{qty}</b>
                <button type="button" aria-label={t("More")} onClick={() => changeQty(qty + 1)}>
                  <Plus size={18} />
                </button>
              </div>
            </Field>
            <Field label={t("Total grams")}>
              <input
                className="input"
                inputMode="decimal"
                value={grams}
                onChange={(e) => {
                  const v = numeric(e.target.value);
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
              <span className="label">{t("Kcal")}</span>
              <b>{per(picked.kcal)}</b>
            </div>
            <div>
              <span className="label">{t("Protein")}</span>
              <b>{per(picked.protein_g)} {t("g")}</b>
            </div>
            <div>
              <span className="label">{t("Carbs")}</span>
              <b>{per(picked.carbs_g)} {t("g")}</b>
            </div>
            <div>
              <span className="label">{t("Fats")}</span>
              <b>{per(picked.fat_g)} {t("g")}</b>
            </div>
          </div>
          <button
            className="btn primary"
            style={{ marginTop: 20 }}
            disabled={g <= 0 || per(picked.kcal) < 1}
            onClick={() =>
              log(
                {
                  name: `${picked.name} (${Math.round(g)} ${t("g")})`,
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
            {t("Log this")}
          </button>
        </>
      )}
    </Sheet>
  );
}
