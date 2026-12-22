import { Lock } from "lucide-react";
import { useStore } from "../store";
import { count, t } from "../i18n";

/** Shown in place of a feature that needs an account. Leaving guest mode lands on the sign-in screen. */
export function GuestLock({ what }: { what: "search" | "insights" }) {
  const { signOut } = useStore();
  return (
    <div className="card pad guest-lock">
      <Lock size={22} />
      <p>{what === "insights" ? t("Sign in to use Insights.") : t("Sign in to use food and brand search and AI estimates.")}</p>
      <button type="button" className="btn primary" onClick={() => void signOut()}>
        {t("Sign in")}
      </button>
    </div>
  );
}

export function GuestBanner() {
  const { guestDaysLeft, signOut } = useStore();
  return (
    <div className="guest-banner" role="status">
      <span>
        {t("Guest preview · {days} left. Nothing is saved.", { days: count("day", guestDaysLeft) })}
      </span>
      <button type="button" onClick={() => void signOut()}>
        {t("Sign up")}
      </button>
    </div>
  );
}
