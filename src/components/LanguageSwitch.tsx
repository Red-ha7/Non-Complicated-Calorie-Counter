import { setLang, t, useLang, type Lang } from "../i18n";

// Each language is named in itself, so it can be found by someone who can't read the other one.
const LANGS: { id: Lang; name: string }[] = [
  { id: "en", name: "English" },
  { id: "ar", name: "العربية" },
];

export function LanguageSwitch() {
  const lang = useLang();
  return (
    <div className="lang-switch" dir="ltr" role="group" aria-label={t("Language")}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" lang={l.id} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
          {l.name}
        </button>
      ))}
    </div>
  );
}
