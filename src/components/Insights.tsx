import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, History, Sparkles } from "lucide-react";
import { useStore } from "../store";
import { KCAL_PER_KG } from "../data";
import { fetchInsights, type Insights as InsightsData } from "../lib/api";
import { ChartArt } from "./Art";
import { GuestLock } from "./GuestLock";
import { dayKey, fmtWeekdayShort, fromKey } from "../lib/dates";
import { count, getLang, ltr, t } from "../i18n";

const RANGES = [7, 30, 90] as const;
const nf = new Intl.NumberFormat("en-US");
const cal = (n: number) => count("cal", n, nf.format(n));

// Last result per user and range. Opening the tab shows this straight away and refreshes it in the
// background, so the screen never waits on the network round trip to the database.
const cache = new Map<string, InsightsData>();
const keyOf = (userId: string | null, range: number) => `${userId ?? "anon"}:${range}`;

/** Warm the cache right after sign-in so the very first visit is instant too. */
export function prefetchInsights(userId: string | null) {
  fetchInsights(7, dayKey(new Date()))
    .then((d) => cache.set(keyOf(userId, 7), d))
    .catch(() => {});
}

export function Insights() {
  const { guest } = useStore();
  return guest ? <GuestLock what="insights" /> : <InsightsView />;
}

function InsightsView() {
  const { profile, dataVersion, showToast, userId } = useStore();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const [data, setData] = useState<InsightsData | null>(() => cache.get(keyOf(userId, 7)) ?? null);
  const [failed, setFailed] = useState(false);

  // The numbers are computed by the database (insights_overview); refetch when snacks change.
  useEffect(() => {
    let cancelled = false;
    // Show the last known numbers for this range immediately, then refresh them.
    const cached = cache.get(keyOf(userId, range));
    setData(cached ?? null);
    fetchInsights(range, dayKey(new Date()))
      .then((d) => {
        cache.set(keyOf(userId, range), d);
        if (cancelled) return;
        setData(d);
        setFailed(false);
      })
      .catch(() => {
        if (cancelled) return;
        // With cached numbers on screen, a failed refresh is not worth interrupting the person.
        if (cached) return;
        setFailed(true);
        showToast(t("Couldn't load your insights. Try again."));
      });
    return () => {
      cancelled = true;
    };
  }, [range, dataVersion, showToast, userId]);

  const loading = !data && !failed;
  const goal = data?.goal || profile.savedGoal;
  const surplus = data?.weekCalories ?? 0;
  const weekGoal = goal * 7;
  const gained = surplus / KCAL_PER_KG;
  const weekLogged = data?.weekDaysLogged ?? 0;
  const daysOnGoal = data?.daysOnGoal ?? 0;
  const avg = data?.historyAvgCalories ?? 0;
  const history = (data?.history ?? []).map((h) => ({ d: fromKey(h.day), cal: h.calories }));

  const message = failed
    ? t("We couldn't load your numbers. Switch tabs to try again.")
    : weekLogged === 0
      ? t("Log a few snacks this week to see your pace.")
      : t("You average {cal} on days you log — {pct}% of your daily goal.", {
          cal: cal(Math.round(surplus / weekLogged)),
          pct: Math.round((surplus / weekLogged / goal) * 100),
        });

  return (
    <div className="stack gap-20 fade-in" style={{ opacity: loading ? 0.5 : 1, transition: "opacity 0.2s" }} aria-busy={loading}>
      <header>
        <p className="eyebrow">{t("Your rhythm")}</p>
        <h1 className="h1 title-icon" style={{ marginTop: 10 }}>
          <History size={36} strokeWidth={2} /> {t("Insights")}
        </h1>
      </header>

      <section className="card pad">
        <div className="week-top">
          <div>
            <div className="eyebrow" style={{ fontSize: 13 }}>
              <CalendarDays size={16} /> {t("This week")}
            </div>
            <div className="range">
              {t("Sun")} <ArrowRight size={24} /> {t("today")}
            </div>
          </div>
          <div className="days-on">
            <div className="n" dir="ltr">
              {daysOnGoal}
              <i>/7</i>
            </div>
            <div className="label">{t("Days on goal")}</div>
          </div>
        </div>

        <div className="week-stats">
          <div>
            <div className="label">{t("Total surplus")}</div>
            <div className="v">
              {ltr(`+${nf.format(surplus)}`)} <small>/ {nf.format(weekGoal)} {t("cal")}</small>
            </div>
            <div className="progress">
              <i style={{ width: `${Math.min(surplus / weekGoal, 1) * 100}%` }} />
            </div>
          </div>
          <div>
            <div className="label">{t("Est. weight gained")}</div>
            <div className="v">
              {ltr(`+${gained.toFixed(2)}`)} <small>{t("kg")}</small>
            </div>
          </div>
        </div>
      </section>

      <section className="note-card">
        <div className="label">
          <Sparkles size={20} /> {t("Right now")}
        </div>
        <p>{message}</p>
      </section>

      <h2 className="h2" style={{ marginTop: 12 }}>
        {t("Snack history")}
      </h2>
      <div className="seg" role="tablist">
        {RANGES.map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={range === r}
            className={range === r ? "on" : ""}
            onClick={() => setRange(r)}
          >
            {getLang() === "ar" ? count("day", r) : t("{n} Days", { n: r })}
          </button>
        ))}
      </div>

      {history.length === 0 ? (
        <div className="card empty" style={{ padding: "48px 24px" }}>
          <div className="art disc">
            <ChartArt />
          </div>
          <h3>{t("No snacks logged.")}</h3>
          <p>{t("Log a snack to start building your history.")}</p>
        </div>
      ) : (
        <>
          <p className="sub" style={{ margin: 0 }}>
            {t("{days} logged · avg {cal}", { days: count("day", history.length), cal: cal(avg) })}
          </p>
          <div className="stack" style={{ gap: 12 }}>
            {history.map(({ d, cal: eaten }) => (
              <div className="hist-row" key={dayKey(d)}>
                <span className="d">{fmtWeekdayShort(d)}</span>
                <span className="kcal">{cal(eaten)}</span>
                <span className="s">{eaten >= goal ? t("Goal hit") : t("{cal} short", { cal: cal(goal - eaten) })}</span>
                <div className="bar">
                  <i className={eaten >= goal ? "hit" : ""} style={{ width: `${Math.min(eaten / goal, 1) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
