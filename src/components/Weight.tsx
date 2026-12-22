import { useId, useState, type FormEvent } from "react";
import { Calendar, Scale, Target, TrendingDown, TrendingUp, X } from "lucide-react";
import { useStore } from "../store";
import { addDays, dayKey, fromKey, fmtMonthDay, fmtWeekdayLong, fmtWeekdayShort } from "../lib/dates";
import { DatePicker } from "./DatePicker";
import { count, ltr, t, type TKey } from "../i18n";
import { numeric } from "../i18n/text";

const one = (n: number) => n.toFixed(1);
const signed = (n: number, digits = 1) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(digits)}`;

const kgText = (value: string) => `${value.startsWith("\u2066") ? value : ltr(value)} ${t("kg")}`;

function Trend({ points }: { points: { date: string; kg: number }[] }) {
  const gid = useId();
  const W = 340;
  const H = 180;
  const padX = 8;
  const padTop = 18;
  const padBottom = 46;
  const kgs = points.map((p) => p.kg);
  const lo = Math.min(...kgs);
  const hi = Math.max(...kgs);
  const span = hi - lo || 1;

  // Entries are evenly spaced, like the reference, rather than scaled by date.
  const xy = points.map((p, i) => [
    padX + (i / Math.max(points.length - 1, 1)) * (W - padX * 2),
    padTop + (1 - (p.kg - lo) / span) * (H - padTop - padBottom),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${xy[xy.length - 1][0]} ${H} L${xy[0][0]} ${H} Z`;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("Weight trend")}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.3" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {xy.map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="4.5" ry="4.5" fill="var(--surface)" stroke="currentColor" strokeWidth="2.5" />
      ))}
    </svg>
  );
}

export function Weight() {
  const { weights, addWeight, removeWeight, profile, showToast } = useStore();
  const today = dayKey(new Date());
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState("");
  // First tap arms the delete button, second tap deletes. No browser popup, which some browsers suppress.
  const [armed, setArmed] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = parseFloat(kg);
    if (!Number.isFinite(v) || v < 20 || v > 300) {
      showToast(t("Enter a weight between 20 and 300 kg"));
      return;
    }
    if (!date || date > today) {
      showToast(t("Pick today or an earlier day"));
      return;
    }
    const replacing = weights.some((w) => w.date === date);
    addWeight(date, Math.round(v * 10) / 10);
    setKg("");
    const when = date === today ? t("today") : fmtMonthDay(fromKey(date));
    showToast(t(replacing ? "Updated {kg} kg for {when}" : "Logged {kg} kg for {when}", { kg: one(v), when }));
  };

  const n = weights.length;
  const latest = weights[n - 1];
  const first = weights[0];

  let body = null;
  if (n > 0) {
    const kgs = weights.map((w) => w.kg);
    const change = latest.kg - first.kg;
    const weeks =
      (fromKey(latest.date).getTime() - fromKey(first.date).getTime()) / (7 * 86_400_000);
    const perWeek = weeks > 0 ? change / weeks : 0;
    const avg = kgs.reduce((a, b) => a + b, 0) / n;

    const cutoff = fromKey(latest.date).getTime() - 28 * 86_400_000;
    const recent = weights.filter((w) => fromKey(w.date).getTime() >= cutoff);
    const last4 = recent.length > 1 ? latest.kg - recent[0].kg : 0;

    const goalSpan = profile.goalKg - profile.weightKg;
    const pct = goalSpan > 0 ? Math.max(0, Math.min(1, (latest.kg - profile.weightKg) / goalSpan)) : 0;
    const toGo = profile.goalKg - latest.kg;
    const weeksToGo = perWeek > 0 && toGo > 0 ? Math.round(toGo / perWeek) : null;

    const stats: { label: TKey; value: string; tone?: "pos" | "neg"; icon?: boolean }[] = [
      { label: "Total change", value: kgText(signed(change)), tone: change >= 0 ? "pos" : "neg", icon: true },
      { label: "Per week", value: kgText(signed(perWeek, 2)), tone: perWeek >= 0 ? "pos" : "neg", icon: true },
      { label: "Average weight", value: kgText(one(avg)) },
      { label: "Range", value: ltr(`${one(Math.min(...kgs))}–${one(Math.max(...kgs))}`) },
      { label: "Last 4 weeks", value: kgText(signed(last4)), tone: last4 >= 0 ? "pos" : "neg", icon: true },
      { label: "Entries", value: String(n) },
    ];

    body = (
      <>
        <section className="card latest">
          <div className="label">{t("Latest weigh-in")}</div>
          <div className="num">
            {one(latest.kg)} <small>{t("kg")}</small>
          </div>
          <div className="when">{fmtWeekdayLong(fromKey(latest.date))}</div>
        </section>

        {n === 1 && (
          <p className="sub" style={{ textAlign: "center", margin: "4px 12px" }}>
            {t("That’s your starting weight. Log another weigh-in, ideally weekly, to see your trend.")}
          </p>
        )}

        {n > 1 && (
          <section className="card pad" style={{ padding: "22px 22px 18px" }}>
            <div className="label icon">
              <Calendar size={14} /> {t("Trend ({n} entries)", { n })}
            </div>
            <Trend points={weights} />
            <div className="chart-axis" style={{ marginTop: -34 }}>
              <span>{fmtMonthDay(fromKey(first.date))}</span>
              <span>{fmtMonthDay(fromKey(latest.date))}</span>
            </div>
          </section>
        )}

        <section className="card pad" style={{ padding: 22 }}>
          <div className="row between">
            <div className="label icon">
              <Target size={14} /> {t("Goal progress")}
            </div>
            <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
              {kgText(ltr(`${one(profile.weightKg)} → ${one(profile.goalKg)}`))}
            </span>
          </div>
          <div className="progress" style={{ height: 14, marginTop: 16 }}>
            <i style={{ width: `${pct * 100}%` }} />
          </div>
          <div className="goal-row">
            <div>
              <div className="v">{Math.round(pct * 100)}%</div>
              <div className="label" style={{ marginTop: 6 }}>{t("Complete")}</div>
            </div>
            <div style={{ textAlign: "end" }}>
              <div className="v">
                {ltr(toGo > 0 ? `+${one(toGo)}` : "0.0")} <small>{t("kg")}</small>
              </div>
              <div className="label" style={{ marginTop: 6 }}>{t("To goal")}</div>
            </div>
          </div>
          <div className="goal-note">
            {toGo <= 0
              ? t("Goal reached — nice work.")
              : weeksToGo
                ? t("~{weeks} to your goal at current pace.", { weeks: count("week", weeksToGo) })
                : t("Log more weigh-ins to estimate your pace.")}
          </div>
        </section>

        <div className="stats">
          {stats.map((s) => {
            const Icon = s.tone === "neg" ? TrendingDown : TrendingUp;
            return (
              <div className="stat" key={s.label}>
                <div className="label icon">
                  {s.icon && <Icon size={12} />} {t(s.label)}
                </div>
                <div className={`v${s.tone ? ` ${s.tone}` : ""}`}>{s.value}</div>
              </div>
            );
          })}
        </div>

        <h2 className="h2" style={{ marginTop: 12 }}>{t("History")}</h2>
        <div className="stack" style={{ gap: 12 }}>
          {[...weights].reverse().map((w, i, arr) => {
            const prev = arr[i + 1];
            const delta = prev ? w.kg - prev.kg : null;
            return (
              <div className="weigh-item" key={w.id}>
                <div>
                  <div className="kg">{kgText(one(w.kg))}</div>
                  <div className="dt">{fmtWeekdayShort(fromKey(w.date))}</div>
                </div>
                <div className="row" style={{ gap: 10 }}>
                  {delta !== null && (
                    <div className={`delta${delta < 0 ? " neg" : ""}`}>
                      {delta < 0 ? <TrendingDown size={16} /> : <TrendingUp size={16} />}
                      {kgText(signed(delta))}
                    </div>
                  )}
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label={t(armed === w.id ? "Confirm delete weigh-in of {kg} kg" : "Delete weigh-in of {kg} kg", { kg: one(w.kg) })}
                    style={armed === w.id ? { width: "auto", padding: "0 12px", color: "var(--negative)" } : undefined}
                    onClick={() => {
                      if (armed === w.id) removeWeight(w.id);
                      else setArmed(w.id);
                    }}
                    onBlur={() => setArmed(null)}
                  >
                    {armed === w.id ? t("Delete?") : <X size={16} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <div className="stack gap-16 fade-in">
      <header style={{ marginBottom: 4 }}>
        <p className="eyebrow">{t("Sunday ritual")}</p>
        <h1 className="h1 title-icon" style={{ marginTop: 10 }}>
          <Scale size={34} strokeWidth={2} /> {t("Weight")}
        </h1>
      </header>

      <form className="card sm weigh-card" onSubmit={submit}>
        <div className="label">{t("Log a weigh-in")}</div>

        <div style={{ marginTop: 12 }}>
          <DatePicker
            value={date}
            onChange={setDate}
            max={today}
            marked={new Set(weights.map((w) => w.date))}
            label={t("Weigh-in date")}
          />
        </div>

        <div className="quick-dates" role="group" aria-label={t("Quick dates")}>
          {(
            [
              ["Today", today],
              ["Yesterday", dayKey(addDays(new Date(), -1))],
              ["1 week ago", dayKey(addDays(new Date(), -7))],
            ] as const
          ).map(([label, d]) => (
            <button
              type="button"
              key={label}
              className={`tag-btn${date === d ? " on" : ""}`}
              aria-pressed={date === d}
              onClick={() => setDate(d)}
            >
              {t(label)}
            </button>
          ))}
        </div>
        {weights.some((w) => w.date === date) && (
          <p className="date-note" role="status">
            {t("You already have a weigh-in on this day. Logging again replaces it.")}
          </p>
        )}

        <div className="weigh-form two">
          <input
            className="input"
            inputMode="decimal"
            placeholder={t("Weight in kg")}
            value={kg}
            onChange={(e) => setKg(numeric(e.target.value))}
            aria-label={t("Weight in kilograms")}
          />
          <button className="btn primary" disabled={!kg}>
            {t("Log")}
          </button>
        </div>
      </form>

      {body ?? (
        <div className="card empty">
          <h3>{t("No weigh-ins yet.")}</h3>
          <p>{t("Log your first one above to see your trend.")}</p>
        </div>
      )}
    </div>
  );
}
