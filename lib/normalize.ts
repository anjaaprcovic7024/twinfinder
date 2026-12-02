// Shared normalisation so the same artist or song matches between users no
// matter where the name came from (search, screenshot, typed by hand).

const CJK = "\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af\\uff00-\\uffef";

// OCR puts spaces between Japanese/Chinese characters; glue them back.
export function joinCjk(s: string) {
  const re = new RegExp(`([${CJK}])\\s+(?=[${CJK}])`, "g");
  return s.replace(re, "$1");
}

export function normName(s: string): string {
  return joinCjk(s)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // drop accents: Måneskin = Maneskin
    .replace(/đ/gi, "d") // OCR reads Đ as D, so match that
    .toLowerCase()
    .replace(/\s*[(（].*?[)）]\s*/g, " ") // "(feat. x)", "(CV: ...)"
    .replace(/['’`".,!?]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function artistKey(name: string) {
  return normName(name);
}

export function trackKey(title: string, artist: string) {
  return `${normName(title)}|${normName(artist)}`;
}
