/** Helpers for text people type, which may use Arabic digits and letter variants. */

/** ٠-٩ and ۰-۹ become 0-9, and the Arabic decimal mark becomes a dot. */
export const latinDigits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫،]/g, ".");

/** Keeps only a number (digits and dot) from a field, whichever keyboard typed it. */
export const numeric = (s: string) => latinDigits(s).replace(/[^\d.]/g, "");

/** Folds the Arabic spellings people use interchangeably, so searching is forgiving. */
export const foldArabic = (s: string) =>
  s
    .replace(/[\u064B-\u0652\u0640]/g, "") // short vowels and stretching
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/(^|\s)ال(?=\S{2,})/g, "$1");

export const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);
