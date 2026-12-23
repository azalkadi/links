export const arabicNumber = new Intl.NumberFormat("ar-SA", { numberingSystem: "arab", useGrouping: false });

export function normalizeArabic(text) {
  return text.normalize("NFKD").replace(/\p{Mark}|ـ/gu, "").replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.codePointAt(0) & 15))
    .trim().toLowerCase();
}
