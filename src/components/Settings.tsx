import { useState } from "react";
import { ArrowLeft, LogOut, Save } from "lucide-react";
import { Field } from "./ui";
import { activityOptions, appetiteOptions, paceOptions, workoutOptions } from "../data";
import { recalculatedGoal, useStore } from "../store";
import { addDays, fmtLong } from "../lib/dates";
import type { Profile } from "../types";
import { count, ltr, t, tx } from "../i18n";
import { numeric } from "../i18n/text";
import { LanguageSwitch } from "./LanguageSwitch";

type NumKey = "age" | "heightCm" | "sleepHrs" | "weightKg" | "goalKg";

function Select({
  value,
  options,
  onChange,
  label = tx,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  /** How an option is worded on screen; the stored value stays the same. */
  label?: (v: string) => string;
}) {
  return (
    <select className="input box" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o}>{label(o)}</option>
      ))}
    </select>
  );
}

export function Settings({ onBack }: { onBack: () => void }) {
  const { profile, setProfile, showToast, signOut, deleteAccount, guest } = useStore();
  const [draft, setDraft] = useState<Profile>(profile);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft((d) => ({ ...d, [k]: v }));
  // What is in the number boxes, so a half-typed "62." isn't rewritten to "62".
  const [typed, setTyped] = useState<Partial<Record<NumKey, string>>>({});
  const setNum = (k: NumKey, raw: string) => {
    const text = numeric(raw);
    setTyped((prev) => ({ ...prev, [k]: text }));
    set(k, parseFloat(text) || 0);
  };

  const goal = recalculatedGoal(draft.pace);
  const pace = paceOptions.find((p) => p.label === draft.pace)?.kgPerWeek ?? 0.5;
  const toGain = draft.goalKg - draft.weightKg;
  const target = toGain > 0 ? addDays(new Date(), Math.ceil((toGain / pace) * 7)) : null;

  const [saving, setSaving] = useState(false);
  // Confirmed in the page: some browsers suppress window.confirm, which silently means "no".
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = async () => {
    if (saving) return;
    const ok =
      draft.sleepHrs >= 3 && draft.sleepHrs <= 14 &&
      draft.age >= 10 && draft.age <= 100 &&
      draft.heightCm >= 100 && draft.heightCm <= 230 &&
      draft.weightKg >= 25 && draft.weightKg <= 250 &&
      toGain > 0;
    if (!ok) {
      showToast(t("Check your age, height, sleep and weights. Goal weight must be above current."));
      return;
    }
    setSaving(true);
    const saved = await setProfile({ ...draft, name: draft.name.trim() || profile.name, savedGoal: goal });
    setSaving(false);
    if (saved) showToast(t("Saved. Your Today goal is now {cal}", { cal: count("cal", goal) }));
  };

  const numField = (k: NumKey) => (
    <input
      className="input box"
      inputMode="decimal"
      value={typed[k] ?? (draft[k] === 0 ? "" : String(draft[k]))}
      onChange={(e) => setNum(k, e.target.value)}
    />
  );

  return (
    <div className="stack fade-in" style={{ gap: 28 }}>
      <header className="row" style={{ justifyContent: "center", position: "relative", minHeight: 52 }}>
        <button
          className="icon-btn soft"
          style={{ position: "absolute", left: 0, top: 4 }}
          onClick={onBack}
          aria-label={t("Back")}
        >
          <ArrowLeft size={20} />
        </button>
        <div style={{ textAlign: "center" }}>
          <p className="eyebrow" style={{ fontSize: 11 }}>
            {t("Yours to shape")}
          </p>
          <h1 className="h2" style={{ fontSize: 28, marginTop: 4 }}>
            {t("Settings")}
          </h1>
        </div>
      </header>

      <section className="settings-group">
        <h2>{t("Language")}</h2>
        <LanguageSwitch />
      </section>

      <section className="settings-group">
        <h2>{t("Identity")}</h2>
        <div className="card pad form-grid" style={{ padding: 24, borderRadius: 28 }}>
          <div className="full">
            <Field label={t("Name")}>
              <input
                className="input box"
                maxLength={40}
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
          </div>
          <Field label={t("Age")}>{numField("age")}</Field>
          <Field label={t("Sex")}>
            <Select value={draft.sex} options={["Male", "Female"]} onChange={(v) => set("sex", v as Profile["sex"])} />
          </Field>
        </div>
      </section>

      <section className="settings-group">
        <h2>{t("Body")}</h2>
        <div className="card pad form-grid" style={{ padding: 24, borderRadius: 28 }}>
          <Field label={t("Height (cm)")}>{numField("heightCm")}</Field>
          <Field label={t("Sleep (hrs)")}>{numField("sleepHrs")}</Field>
          <Field label={t("Current weight (kg)")}>{numField("weightKg")}</Field>
          <Field label={t("Goal weight (kg)")}>{numField("goalKg")}</Field>
        </div>
      </section>

      <section className="settings-group">
        <h2>{t("Lifestyle")}</h2>
        <div className="card pad stack gap-16" style={{ padding: 24, borderRadius: 28 }}>
          <Field label={t("Activity level")}>
            <Select value={draft.activity} options={activityOptions} onChange={(v) => set("activity", v)} />
          </Field>
          <Field label={t("Gain pace")}>
            <Select
              value={draft.pace}
              options={paceOptions.map((p) => p.label)}
              onChange={(v) => set("pace", v)}
            />
          </Field>
          <Field label={t("Workouts per week")}>
            <Select value={draft.workouts} options={workoutOptions} label={ltr} onChange={(v) => set("workouts", v)} />
          </Field>
          <Field label={t("Appetite")}>
            <Select value={draft.appetite} options={appetiteOptions} onChange={(v) => set("appetite", v)} />
          </Field>
        </div>
      </section>

      <section className="settings-group">
        <h2>{t("Daily Snack Goal")}</h2>
        <div className="card goal-card" style={{ borderRadius: 28 }}>
          <div className="label">{t("Recalculated snack goal")}</div>
          <div className="num">{goal}</div>
          <div className="label" style={{ letterSpacing: "0.22em" }}>
            {t("Extra cal from snacks")}
          </div>
          <p>
            {t("On top of your normal meals. NC3 tracks snacks only.")}
            {target && <> {t("Goal reached around {date}.", { date: fmtLong(target) })}</>}
          </p>
          <p>{t("Saving updates the goal shown on your Today ring.")}</p>
        </div>
      </section>

      <p className="note" style={{ margin: 0, padding: 0, textAlign: "center" }}>
        {t("privacy")}
      </p>

      {guest && (
        <p className="note" style={{ margin: 0, padding: 0, textAlign: "center" }}>
          {t("You’re trying the app as a guest. Nothing is saved.")}
        </p>
      )}

      <button
        className="btn soft"
        style={{ height: 56 }}
        onClick={() => void signOut()}
      >
        <LogOut size={20} /> {guest ? t("Sign up or sign in") : t("Sign out")}
      </button>

      {!guest && !confirmDelete && (
        <button className="danger" onClick={() => setConfirmDelete(true)}>
          {t("Delete account")}
        </button>
      )}
      {!guest && confirmDelete && (
        <div role="alert">
          <p>{t("Delete your account and all your data? This can’t be undone.")}</p>
          <button
            className="danger"
            onClick={() => {
              setConfirmDelete(false);
              showToast(t("Deleting your account…"));
              void deleteAccount();
            }}
          >
            {t("Yes, delete everything")}
          </button>
          <button className="link" onClick={() => setConfirmDelete(false)}>
            {t("Keep my account")}
          </button>
        </div>
      )}

      <div className="save-bar">
        <button className="btn primary" style={{ height: 60 }} disabled={saving} onClick={save}>
          <Save size={20} /> {saving ? t("Saving…") : t("Save changes")}
        </button>
      </div>
    </div>
  );
}
