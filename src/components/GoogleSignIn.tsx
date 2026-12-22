import { useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import { t, useLang } from "../i18n";

// Public by design: the browser sends it to Google on every sign-in.
const CLIENT_ID = "244100030494-91q6tb77a6mkpflamscnm87942do3u5k.apps.googleusercontent.com";
const SCRIPT = "https://accounts.google.com/gsi/client";

type GoogleId = {
  initialize: (config: Record<string, unknown>) => void;
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let loading: Promise<GoogleId> | null = null;
let loadedLang = "";

/** Google's script picks its button language when it loads, so a change of language loads it again. */
function loadGoogle(lang: string): Promise<GoogleId> {
  if (loading && loadedLang !== lang) {
    loading = null;
    document.querySelector(`script[src^="${SCRIPT}"]`)?.remove();
    delete window.google;
  }
  loadedLang = lang;
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      loading = null;
      script.remove();
      reject(new Error("Google script unavailable"));
    };
    script.src = `${SCRIPT}?hl=${lang}`;
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google.accounts.id) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

/** Google gets the SHA-256 of the nonce, Supabase the original, so a stolen token can't be replayed. */
async function makeNonce() {
  const raw = crypto.randomUUID();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

/**
 * Google's own button, so the consent screen names this site instead of the Supabase address.
 * `fallback` is shown if Google's script can't load (for example behind a content blocker).
 */
export function GoogleSignIn({ onError, fallback }: { onError: (message: string) => void; fallback: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const lang = useLang();
  const report = useRef(onError);
  report.current = onError;

  useEffect(() => {
    let alive = true;
    (async () => {
      const [google, nonce] = await Promise.all([loadGoogle(lang), makeNonce()]);
      const parent = box.current;
      if (!alive || !parent) return;
      google.initialize({
        client_id: CLIENT_ID,
        nonce: nonce.hashed,
        callback: async ({ credential }: { credential: string }) => {
          const { error } = await supabase.auth.signInWithIdToken({
            provider: "google",
            token: credential,
            nonce: nonce.raw,
          });
          if (error) report.current(t("Google sign-in didn't work. Please try again."));
        },
      });
      parent.replaceChildren();
      google.renderButton(parent, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        logo_alignment: "center",
        locale: lang,
        width: Math.min(parent.clientWidth, 400), // Google's maximum
      });
    })().catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [lang]);

  if (failed) return <>{fallback}</>;
  // colorScheme stops the browser painting a white box behind Google's iframe in dark mode.
  return <div ref={box} style={{ display: "flex", justifyContent: "center", minHeight: 44, colorScheme: "light" }} />;
}
