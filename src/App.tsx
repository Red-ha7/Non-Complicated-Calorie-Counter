import { useEffect, useState } from "react";
import { Auth } from "./components/Auth";
import { GuestBanner } from "./components/GuestLock";
import { Ideas } from "./components/Ideas";
import { Insights, prefetchInsights } from "./components/Insights";
import { Library } from "./components/Library";
import { LogoSymbol } from "./components/Logo";
import { Settings } from "./components/Settings";
import { Today } from "./components/Today";
import { TabBar, Toast } from "./components/ui";
import { Weight } from "./components/Weight";
import { StoreProvider, useStore } from "./store";
import { Onboarding } from "./components/Onboarding";
import type { Overlay, Tab } from "./types";
import { t, useLang } from "./i18n";

function Shell() {
  const [tab, setTab] = useState<Tab>("today");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [libraryDay, setLibraryDay] = useState<Date>(); // the day saved snacks get added to
  const { userId, guest } = useStore();

  // Load the Insights numbers in the background so that tab opens instantly.
  useEffect(() => {
    if (userId) prefetchInsights(userId);
  }, [userId]);

  // Each screen starts at the top, like a fresh page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, overlay]);

  const goTab = (t: Tab) => {
    setOverlay(null);
    setLibraryDay(undefined);
    setTab(t);
  };

  let screen;
  if (overlay === "library") screen = <Library day={libraryDay} onBack={() => setOverlay(null)} />;
  else if (overlay === "settings")
    screen = <Settings onBack={() => setOverlay(null)} />;
  else if (tab === "today")
    screen = (
      <Today
        startDay={libraryDay}
        onOpenLibrary={(day) => {
          setLibraryDay(day);
          setOverlay("library");
        }}
        onOpenSettings={() => setOverlay("settings")}
      />
    );
  else if (tab === "insights") screen = <Insights />;
  else if (tab === "weight") screen = <Weight />;
  else screen = <Ideas />;

  return (
    <>
      <main
        className="app"
        style={{ paddingBottom: overlay === "settings" || (tab === "today" && !overlay) ? 200 : undefined }}
      >
        {guest && <GuestBanner />}
        {screen}
      </main>
      <TabBar active={overlay ? null : tab} onChange={goTab} />
    </>
  );
}

function Gate() {
  const { loading, loadError, retry, signOut, signedIn, onboarded } = useStore();

  if (loadError) {
    return (
      <main className="auth">
        <div className="card empty">
          <h3>{t("Couldn’t load your data.")}</h3>
          <p>{t("Check your connection and try again.")}</p>
          <button className="btn primary inline" style={{ margin: "24px auto 0" }} onClick={retry}>
            {t("Try again")}
          </button>
          <button className="link" style={{ marginTop: 16 }} onClick={() => signOut()}>
            {t("Sign out")}
          </button>
        </div>
      </main>
    );
  }
  if (loading) {
    return (
      <main className="auth" aria-busy="true" aria-label={t("Loading")}>
        <LogoSymbol className="brand-symbol" />
      </main>
    );
  }
  if (!signedIn) return <Auth />;
  if (!onboarded) return <Onboarding />;
  return <Shell />;
}

export default function App() {
  useLang(); // re-render everything when the language changes
  return (
    <StoreProvider>
      <Gate />
      <Toast />
    </StoreProvider>
  );
}
