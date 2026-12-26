/** The last digit of a product barcode is worked out from the others, so a misread or typo shows up. */
const checks = (code: string) => {
  let sum = 0;
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight;
  return (10 - (sum % 10)) % 10 === Number(code[code.length - 1]);
};

/** UPC-E is a squeezed UPC-A; its check digit belongs to the full-length number. */
const expandUpcE = (c: string) => {
  const [n, a, b, d, e, f, g, check] = c;
  const body =
    g <= "2" ? `${a}${b}${g}0000${d}${e}${f}`
    : g === "3" ? `${a}${b}${d}00000${e}${f}`
    : g === "4" ? `${a}${b}${d}${e}00000${f}`
    : `${a}${b}${d}${e}${f}0000${g}`;
  return `${n}${body}${check}`;
};

/** True for a well-formed EAN-8, UPC-E, UPC-A, EAN-13 or GTIN-14. */
export function isValidBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  return checks(code) || (code.length === 8 && checks(expandUpcE(code)));
}
