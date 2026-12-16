/**
 * NC³ logo, drawn from the masters in brand/svg (regenerate with brand/source/build.py).
 * Colours come from the --brand-* tokens in styles.css.
 */

// The three plates: two Pine rings and the Paprika core.
const PLATES = [
  "M198.07 156A104 104 0 1 1 198.07 52L179.01 63A82 82 0 1 0 179.01 145Z",
  "M159.28 150.17A69 69 0 1 1 159.28 57.83L142.93 72.55A47 47 0 1 0 142.93 135.45Z",
];
const CORE = "M127.01 132.19A34 34 0 1 1 127.01 75.81L114.71 94.05A12 12 0 1 0 114.71 113.95Z";

// Wordmark letters, placed next to the symbol.
const N_C =
  "M0 0L20 0L20 100L0 100ZM62.68 0L82.68 0L82.68 100L62.68 100ZM0 0L24.94 0L82.68 100L57.74 100Z" +
  "M189.07 83.26A51.75 51.75 0 1 1 189.07 16.74L172.98 30.23A30.75 30.75 0 1 0 172.98 69.77Z";
const THREE =
  "M194.85 -1L236.99 -1L236.99 13.4L194.85 13.4ZM225.69 -1L236.99 -1L236.99 8.87L210.06 35.7L199.58 25.21Z" +
  "M199.58 25.21A24.48 24.48 0 1 1 195.69 54.76L208.53 47.34A9.65 9.65 0 1 0 210.06 35.7Z";

type Props = { className?: string; title?: string };

function Plates() {
  return (
    <>
      {PLATES.map((d) => (
        <path key={d} d={d} fill="var(--brand-plate)" />
      ))}
      <path d={CORE} fill="var(--brand-extra)" />
    </>
  );
}

/** The symbol on its own: three plates. */
export function LogoSymbol({ className, title = "NC³" }: Props) {
  return (
    <svg
      className={className}
      viewBox="4 0 208 208"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <Plates />
    </svg>
  );
}

/** Horizontal lockup: symbol + NC³ wordmark. */
export function LogoLockup({ className, title = "NC³" }: Props) {
  return (
    <svg className={className} viewBox="0 0 489.71 208" role="img" aria-label={title}>
      <Plates />
      <g transform="translate(256 56) scale(0.96)">
        <path d={N_C} fill="var(--brand-plate)" />
        <path d={THREE} fill="var(--brand-extra)" />
      </g>
    </svg>
  );
}
