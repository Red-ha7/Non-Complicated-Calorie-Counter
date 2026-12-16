import { Lock } from "lucide-react";
import { useStore } from "../store";

/** Shown in place of a feature that needs an account. Leaving guest mode lands on the sign-in screen. */
export function GuestLock({ what }: { what: string }) {
  const { signOut } = useStore();
  return (
    <div className="card pad guest-lock">
      <Lock size={22} />
      <p>Sign in to use {what}.</p>
      <button type="button" className="btn primary" onClick={() => void signOut()}>
        Sign in
      </button>
    </div>
  );
}

export function GuestBanner() {
  const { guestDaysLeft, signOut } = useStore();
  return (
    <div className="guest-banner" role="status">
      <span>
        Guest preview · {guestDaysLeft} {guestDaysLeft === 1 ? "day" : "days"} left. Nothing is saved.
      </span>
      <button type="button" onClick={() => void signOut()}>
        Sign up
      </button>
    </div>
  );
}
