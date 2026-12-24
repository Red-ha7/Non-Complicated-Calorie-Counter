import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Settings as SettingsIcon,
  X,
} from "lucide-react";
import { AddSheet } from "./AddSheet";
import { BowlArt } from "./Art";
import { LogoSymbol } from "./Logo";
import { useStore } from "../store";
import {
  addDays,
  dayKey,
  fmtTime,
  isSameDay,
  relativeDayLabel,
  startOfDay,
} from "../lib/dates";
import { count, t } from "../i18n";

const R = 100;
const C = 2 * Math.PI * R;

function Ring({ eaten, goal }: { eaten: number; goal: number }) {
  const pct = goal > 0 ? Math.min(eaten / goal, 1) : 0;
  const left = goal - eaten;
  // Shrink the readout as the numbers get longer so it stays inside the ring.
  const len = `+${eaten}/${goal}`.length;
  const size = len <= 6 ? 44 : len <= 8 ? 33 : len <= 9 ? 28 : 24;
  return (
    <div className="ring">
      <svg viewBox="0 0 224 224" aria-hidden>
        <circle className="track" cx="112" cy="112" r={R} fill="none" strokeWidth="18" />
        <circle
          className={`bar${left <= 0 ? " done" : ""}`}
          cx="112"
          cy="112"
          r={R}
          fill="none"
          strokeWidth="18"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - pct)}
          style={{ opacity: eaten > 0 ? 1 : 0 }}
        />
      </svg>
      <div className="center">
        <span className="label">{t("Surplus today")}</span>
        <span className="big" dir="ltr" style={{ fontSize: size }}>
          +{eaten}
          <small>/{goal}</small>
        </span>
        <span className={`togo${left <= 0 ? " done" : ""}`}>
          {left > 0
            ? t("{cal} to goal", { cal: count("cal", left) })
            : left === 0
              ? t("Goal reached")
              : t("{cal} over goal", { cal: count("cal", -left) })}
        </span>
      </div>
    </div>
  );
}

export function Today({
  onOpenLibrary,
  onOpenSettings,
  startDay,
}: {
  onOpenLibrary: (day: Date) => void;
  onOpenSettings: () => void;
  /** The day to show first, so coming back from saved snacks keeps your place. */
  startDay?: Date;
}) {
  const { profile, snacks, removeSnack, streak, loadDay, dayStatus, guest } = useStore();
  const [today, setToday] = useState(() => startOfDay(new Date()));
  const [day, setDay] = useState(startDay ?? today);
  const [adding, setAdding] = useState(false);

  // A tab left open past midnight moves on to the new day.
  useEffect(() => {
    const check = () => {
      const now = startOfDay(new Date());
      if (isSameDay(now, today)) return;
      setDay((d) => (isSameDay(d, today) ? now : d));
      setToday(now);
    };
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [today]);

  // Fetch the viewed day from the database (once per day; cached afterwards).
  useEffect(() => {
    loadDay(day);
  }, [day, loadDay]);

  const daySnacks = useMemo(
    () =>
      snacks
        .filter((s) => s.on === dayKey(day))
        .sort((a, b) => a.at.localeCompare(b.at)),
    [snacks, day],
  );

  const totals = daySnacks.reduce(
    (t, s) => ({
      cal: t.cal + s.calories,
      p: t.p + s.protein,
      c: t.c + s.carbs,
      f: t.f + s.fat,
    }),
    { cal: 0, p: 0, c: 0, f: 0 },
  );

  const isToday = isSameDay(day, today);

  return (
    <div className="stack today fade-in">
      <header className="greet">
        <div>
          <p className="eyebrow brand-eyebrow">
            <LogoSymbol className="brand-mini" title="" /> {t("The daily ritual")}
          </p>
          <h1 className="h1" style={{ marginTop: 8 }}>
            {t("Nourish, {name}.", { name: guest && profile.name === "Guest" ? t("Guest") : profile.name })}
          </h1>
        </div>
        <div className="chips">
          <div className="streak" title={t("Day streak")}>
            <Flame size={18} /> {streak}
          </div>
          <button className="icon-btn" onClick={onOpenSettings} aria-label={t("Settings")}>
            <SettingsIcon size={20} />
          </button>
        </div>
      </header>

      <div className="daybar">
        <button onClick={() => setDay(addDays(day, -1))} aria-label={t("Previous day")}>
          <ChevronLeft size={20} />
        </button>
        <div>
          <div className="live">{isToday ? t("Live") : t("Past")}</div>
          <div className="day">{relativeDayLabel(day, today)}</div>
        </div>
        <button
          onClick={() => setDay(addDays(day, 1))}
          disabled={isToday}
          aria-label={t("Next day")}
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <section className="card ring-card">
        <Ring eaten={totals.cal} goal={profile.savedGoal} />
        <div className="macros">
          <div className="macro protein">
            <div className="label">{t("Protein")}</div>
            <div className="val">{totals.p} {t("g")}</div>
          </div>
          <div className="macro carbs">
            <div className="label">{t("Carbs")}</div>
            <div className="val">{totals.c} {t("g")}</div>
          </div>
          <div className="macro fat">
            <div className="label">{t("Fats")}</div>
            <div className="val">{totals.f} {t("g")}</div>
          </div>
        </div>
      </section>

      <div className="section-head" style={{ marginTop: 8 }}>
        <h2 className="h2">{isToday ? t("Today’s intake") : t("Intake")}</h2>
        <span className="count">
          {count("item", daySnacks.length)}
        </span>
      </div>

      {daySnacks.length === 0 && dayStatus(dayKey(day)) === "loading" ? (
        <div className="stack" style={{ gap: 12 }} aria-busy="true" aria-label={t("Loading your snacks")}>
          {[0, 1].map((i) => (
            <div className="skeleton-row" key={i}>
              <div style={{ flex: 1, display: "grid", gap: 10 }}>
                <div className="skeleton" style={{ width: i ? "52%" : "68%" }} />
                <div className="skeleton" style={{ width: "36%", height: 10 }} />
              </div>
              <div className="skeleton" style={{ width: 64 }} />
            </div>
          ))}
        </div>
      ) : daySnacks.length === 0 ? (
        <div className="card empty">
          <div className="art disc">
            <BowlArt />
          </div>
          <h3>
            {isToday
              ? t("Your first snack of the day? Let’s make it count.")
              : t("Nothing logged this day.")}
          </h3>
          <p>{isToday ? t("Tap the button below to log it.") : t("You can still add one.")}</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {daySnacks.map((s) => (
            <div className="snack-row" key={s.id}>
              <div className="meta">
                <div className="name">{s.name}</div>
                <div className="detail">
                  {fmtTime(new Date(s.at))} · {t("P{p} · C{c} · F{f}", { p: s.protein, c: s.carbs, f: s.fat })}
                </div>
              </div>
              <span className="kcal">{s.calories} {t("kcal")}</span>
              <button
                className="mini-btn"
                onClick={() => removeSnack(s.id)}
                aria-label={t("Remove {name}", { name: s.name })}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="add-wrap">
        <button className="btn primary" style={{ height: 58 }} onClick={() => setAdding(true)}>
          <Plus size={22} /> {t("Add Snack")} <span className="pill">AI</span>
        </button>
      </div>

      {adding && (
        <AddSheet
          day={day}
          onClose={() => setAdding(false)}
          onOpenLibrary={() => onOpenLibrary(day)}
        />
      )}
    </div>
  );
}
