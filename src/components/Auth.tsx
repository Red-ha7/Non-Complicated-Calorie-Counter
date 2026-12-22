import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "./ui";
import { GoogleSignIn } from "./GoogleSignIn";
import { LogoLockup } from "./Logo";
import { useStore } from "../store";
import { t, tx } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";

function GoogleMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.94H1.28v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6v-3.1H1.28a12 12 0 0 0 0 10.8l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.87 8.88 4.76 12 4.76Z" />
    </svg>
  );
}

export function Auth() {
  const { signUp, signIn, signInWithProvider, startGuest, guestDaysLeft, showToast } = useStore();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const edit = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setError("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setError("Enter a valid email address.");
    if (mode === "signup" && password.length < 8) return setError("Use at least 8 characters for your password.");
    if (mode === "signin" && !password) return setError("Enter your password.");

    setBusy(true);
    setInfo("");
    const result = mode === "signup" ? await signUp(mail, password) : await signIn(mail, password);
    setBusy(false);
    if (result.error) return setError(result.error);
    if (result.needsConfirmation) {
      setMode("signin");
      setPassword("");
      setInfo("Almost there. Check your email to confirm your account, then sign in.");
    }
    // On success the session arrives and the app moves on by itself.
  };

  const social = async (provider: "google") => {
    if (busy) return;
    setBusy(true);
    const result = await signInWithProvider(provider);
    setBusy(false);
    if (result.error) showToast(result.error);
  };

  const guest = async () => {
    if (busy) return;
    setBusy(true);
    const result = await startGuest();
    setBusy(false);
    if (result.error) showToast(result.error);
  };

  return (
    <main className="auth fade-in">
      <LanguageSwitch />
      <LogoLockup className="brand-lockup" />
      <h1 className="h1">{t("Non-Complicated.")}</h1>

      <div className="card">
        <h2>{mode === "signup" ? t("Start tracking snacks.") : t("Welcome back.")}</h2>
        <p className="sub" style={{ marginBottom: 28 }}>
          {mode === "signup"
            ? t("Track only snacks. Gain weight, simply.")
            : t("Pick up where you left off.")}
        </p>

        <form className="stack gap-20" onSubmit={submit} noValidate>
          <div className="stack" style={{ gap: 14 }}>
            <GoogleSignIn
              onError={showToast}
              fallback={
                <button type="button" className="btn outline" style={{ height: 64 }} disabled={busy} onClick={() => social("google")}>
                  <GoogleMark /> {t("Continue with Google")}
                </button>
              }
            />
          </div>

          <div className="divider">{t("OR")}</div>

          <Field label={t("Email")}>
            <input
              className="input"
              type="email"
              placeholder="you@example.com"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={edit(setEmail)}
              style={{ height: 58 }}
            />
          </Field>

          <Field label={t("Password")}>
            <div className="pw">
              <input
                className="input"
                type={show ? "text" : "password"}
                placeholder={mode === "signup" ? t("At least 8 characters") : t("Your password")}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={edit(setPassword)}
                style={{ height: 58 }}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? t("Hide password") : t("Show password")}
              >
                {show ? <EyeOff size={22} /> : <Eye size={22} />}
              </button>
            </div>
          </Field>

          {error && (
            <p className="form-error" role="alert">
              {tx(error)}
            </p>
          )}
          {info && (
            <p className="note" role="status" style={{ margin: 0, padding: 0, textAlign: "left" }}>
              {tx(info)}
            </p>
          )}

          <button className="btn primary" style={{ height: 64 }} disabled={busy}>
            {busy ? t("One moment…") : mode === "signup" ? t("Create account") : t("Sign in")}
          </button>

          <button
            type="button"
            className="link"
            onClick={() => {
              setMode(mode === "signup" ? "signin" : "signup");
              setError("");
              setInfo("");
            }}
          >
            {mode === "signup" ? (
              <>
                {t("Already have an account?")} <b>{t("Sign in")}</b>
              </>
            ) : (
              <>
                {t("New here?")} <b>{t("Create account")}</b>
              </>
            )}
          </button>
        </form>
      </div>

      {guestDaysLeft > 0 ? (
        <p className="note">
          {t("Just looking?")}{" "}
          <button type="button" className="guest-link" disabled={busy} onClick={guest}>
            {guestDaysLeft === 3
              ? t("Try it for 3 days")
              : guestDaysLeft === 1
                ? t("Keep trying (1 day left)")
                : t("Keep trying (2 days left)")}
          </button>
          . {t("Nothing is saved.")}
        </p>
      ) : (
        <p className="note">{t("Your 3-day preview has ended. Sign in with Google or email to continue.")}</p>
      )}
    </main>
  );
}
