import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ChartColumn,
  House,
  Lightbulb,
  Scale,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Tab } from "../types";
import { useStore } from "../store";
import { t, type TKey } from "../i18n";

const tabs: { id: Tab; label: TKey; icon: LucideIcon }[] = [
  { id: "today", label: "Today", icon: House },
  { id: "insights", label: "Insights", icon: ChartColumn },
  { id: "weight", label: "Weight", icon: Scale },
  { id: "ideas", label: "Ideas", icon: Lightbulb },
];

export function TabBar({
  active,
  onChange,
}: {
  active: Tab | null;
  onChange: (t: Tab) => void;
}) {
  return (
    <nav className="tabbar" aria-label={t("Main")}>
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          className={`tab${active === id ? " active" : ""}`}
          onClick={() => onChange(id)}
          aria-current={active === id ? "page" : undefined}
        >
          <span className="tab-ico">
            <Icon size={22} strokeWidth={2.25} />
          </span>
          {t(label)}
        </button>
      ))}
    </nav>
  );
}

export function Sheet({
  eyebrow,
  title,
  onClose,
  floating = false,
  children,
}: {
  eyebrow: string;
  title: string;
  onClose: () => void;
  /** A card that floats above the bottom edge and glides up, instead of one attached to the bottom. */
  floating?: boolean;
  children: ReactNode;
}) {
  const [leaving, setLeaving] = useState(false);

  // Floating sheets glide back down before they unmount.
  const close = useCallback(() => {
    if (!floating) return onClose();
    setLeaving((was) => {
      if (!was) window.setTimeout(onClose, 260);
      return true;
    });
  }, [floating, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [close]);

  return (
    <>
      <div className={`backdrop${leaving ? " leaving" : ""}`} onClick={close} />
      <div
        className={`sheet${floating ? " floating" : ""}${leaving ? " leaving" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {!floating && <div className="grab" />}
        <div className="sheet-head">
          <div>
            <p className="eyebrow" style={{ letterSpacing: "0.3em" }}>
              {eyebrow}
            </p>
            <h1 className="h1">{title}</h1>
          </div>
          <button className="icon-btn" onClick={close} aria-label={t("Close")}>
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      {toast}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
