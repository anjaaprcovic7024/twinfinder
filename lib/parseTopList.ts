// Reads "Your Top Songs" style screenshots: each song is a title line
// followed by a line like "Video • 37 listens • SID". The listens line is the
// anchor; everything else on the screen (notes, the mini player, the tab bar)
// is ignored.

import { joinCjk, normName } from "./normalize";

export type ParsedSong = {
  title: string | null;   // null when the title line couldn't be read
  artist: string;
  listens: number;
  truncated: boolean;     // artist ended in "..." on screen
};

const LISTENS_RE = /(\d{1,4})\s*listens?\b\s*[^\p{L}\p{N}]*\s*(.+)$/iu;
const NOTE_RE = /^(you|this|your|in |it |in just|january|february|march|april|may|june|july|august|september|october|november|december)/i;
// Things OCR makes out of the check mark, the menu dots and album art.
const JUNK_TOKENS = new Set(["の", "(の)", "OQ", "OQ)", "QD", "Qo", "rv)", "©)", "@", "s", "9", "6", "x", "|", "»", "«", "・", "ロ"]);

function isJunkToken(t: string) {
  if (JUNK_TOKENS.has(t)) return true;
  const core = t.replace(/[\u2460-\u24ff\u2776-\u2793]/g, ""); // circled digits
  if (!/[\p{L}\p{N}]/u.test(core)) return true; // only symbols
  return false;
}

// At the end of a title, a lone Latin letter is almost always a scrap of the
// check mark or menu icon.
function isTrailingJunk(t: string) {
  return isJunkToken(t) || /^[A-Za-z]$/.test(t);
}

function cleanTitle(raw: string): string | null {
  let tokens = raw.split(/\s+/).filter(Boolean);
  while (tokens.length && isTrailingJunk(tokens[tokens.length - 1])) tokens.pop();
  // Leading junk comes from album art: short lowercase scraps or symbols.
  while (tokens.length > 1) {
    const t = tokens[0];
    const letters = t.replace(/[^\p{L}\p{N}]/gu, "");
    if (isJunkToken(t) || (letters.length <= 2 && !/^\p{Lu}/u.test(letters) && !/[぀-鿿]/.test(t))) {
      tokens.shift();
    } else break;
  }
  const title = joinCjk(tokens.join(" ")).replace(/[・\s]+$/u, "").trim();
  const isCjk = /[\u3040-\u9fff\uac00-\ud7af]/.test(title);
  if (!title || (!isCjk && title.replace(/[^\p{L}\p{N}]/gu, "").length < 3)) return null;
  if (NOTE_RE.test(title) && title.split(" ").length >= 5) return null;
  if (/listens?/i.test(title)) return null;
  if (/^your top songs/i.test(title)) return null;
  return title;
}

function cleanArtist(raw: string): { artist: string; truncated: boolean } | null {
  let s = joinCjk(raw).replace(/^[^\p{L}\p{N}]+/u, "").trim();
  const truncated = /(\.{2,}|…|\.…)\s*$/.test(s) || /\.\s*$/.test(s) && !/\.\s*\w+\.$/.test(s);
  s = s.replace(/[\s.…]+$/u, "");
  s = s.split(",")[0].trim(); // first credited artist
  s = s.replace(/\s*[(（][^)）]*$/u, "").trim(); // cut-off "(CV: ..." credit
  s = s.replace(/[\s°・|]+$/u, "");
  if (s.replace(/[^\p{L}\p{N}]/gu, "").length < 2) return null;
  return { artist: s, truncated };
}

export function parseTopSongs(raw: string): ParsedSong[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: ParsedSong[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(LISTENS_RE);
    if (!m) continue;
    const a = cleanArtist(m[2]);
    if (!a) continue;
    const prev = i > 0 ? lines[i - 1] : "";
    const title = prev && !LISTENS_RE.test(prev) ? cleanTitle(prev) : null;
    out.push({ title, artist: a.artist, listens: Number(m[1]), truncated: a.truncated });
  }
  return out;
}

// Merge songs from several screenshots (they overlap when scrolling).
export function mergeSongs(lists: ParsedSong[][]): ParsedSong[] {
  const seen = new Map<string, ParsedSong>();
  for (const list of lists) {
    for (const s of list) {
      const key = `${normName(s.artist)}|${s.title ? normName(s.title) : `#${s.listens}`}`;
      const prev = seen.get(key);
      if (!prev || (!prev.title && s.title)) seen.set(key, s);
    }
  }
  // Drop title-less duplicates of songs we did read a title for.
  const all = [...seen.values()];
  return all.filter((s) => s.title || !all.some((o) => o !== s && o.title && normName(o.artist) === normName(s.artist) && o.listens === s.listens));
}

// Top artists from the songs, weighted by listens.
export function topArtistsFromSongs(songs: ParsedSong[], limit = 10) {
  const byArtist = new Map<string, { name: string; listens: number; truncated: boolean }>();
  for (const s of songs) {
    const k = normName(s.artist);
    const cur = byArtist.get(k) ?? { name: s.artist, listens: 0, truncated: s.truncated };
    cur.listens += s.listens;
    cur.truncated = cur.truncated && s.truncated;
    if (!s.truncated) cur.name = s.artist;
    byArtist.set(k, cur);
  }
  return [...byArtist.values()].sort((a, b) => b.listens - a.listens).slice(0, limit);
}
