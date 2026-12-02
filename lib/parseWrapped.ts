// Pulls twin details out of OCR text from the Wrapped "twin" slides.
// Works on the text of any slide; fields that aren't on it stay undefined,
// so results from several screenshots can be merged.

export type ParsedTwin = {
  city?: string;
  age?: number;
  starSign?: string;
  listensAt?: string;
  joinedMonth?: number; // 1-12
  joinedYear?: number;
  sharedArtistCount?: number;
  sharedSongTitle?: string;
  sharedSongArtist?: string;
  bridgeArtistA?: string;
  bridgeArtistB?: string;
};

export const STAR_SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const MONTH_RE = new RegExp(`\\b(${MONTHS.join("|")})\\b`, "i");

function clean(s: string) {
  return s.replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}

function sentenceCase(s: string) {
  const t = s.toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function parseWrapped(raw: string): ParsedTwin {
  const out: ParsedTwin = {};
  const lines = raw.split(/\r?\n/).map(clean).filter(Boolean);
  const flat = clean(raw);

  // City: on the line after "...close to", or on the same line.
  const closeIdx = lines.findIndex((l) => /close to/i.test(l));
  if (closeIdx >= 0) {
    const sameLine = lines[closeIdx].split(/close to/i)[1]?.trim();
    const city = sameLine || lines[closeIdx + 1];
    if (city && /[a-z]/i.test(city) && !/^age\b/i.test(city)) out.city = city;
  }

  // Age and star sign: header line "Age Star sign" followed by "18 Pisces".
  const ageMatch = flat.match(/\bAge\b(?:\s+Star sign)?\s+(\d{1,3})\b/i);
  if (ageMatch) out.age = Number(ageMatch[1]);
  const signArea = flat.split(/Star sign/i)[1] ?? "";
  const sign = STAR_SIGNS.find((s) => new RegExp(`\\b${s}\\b`, "i").test(signArea));
  if (sign) out.starSign = sign;

  // Joined Spotify: "December" ... "2020" (may be split across lines).
  const joinedArea = flat.split(/Joined Spotify/i)[1] ?? "";
  const joined = joinedArea.match(new RegExp(`\\b(${MONTHS.join("|")})\\b\\s*(\\d{4})`, "i"));
  if (joined) {
    out.joinedMonth = MONTHS.findIndex((m) => m.toLowerCase() === joined[1].toLowerCase()) + 1;
    out.joinedYear = Number(joined[2]);
  }

  // Usually listens: the line after the header, minus the month that sits in
  // the right-hand column on the same row.
  const listenIdx = lines.findIndex((l) => /usually listens/i.test(l));
  if (listenIdx >= 0) {
    const sameLine = lines[listenIdx]
      .replace(/usually listens/i, "")
      .replace(/joined spotify/i, "")
      .trim();
    let candidate = sameLine || lines[listenIdx + 1] || "";
    const m = candidate.match(MONTH_RE);
    if (m && m.index !== undefined) candidate = candidate.slice(0, m.index);
    candidate = candidate.replace(/[^a-z ]/gi, "").trim();
    if (candidate) out.listensAt = sentenceCase(candidate);
  }

  // "How you're connected" slide.
  const hop = flat.match(/hop from (.+?) to (.+?) without/i);
  if (hop) {
    out.bridgeArtistA = hop[1].trim();
    out.bridgeArtistB = hop[2].trim();
  }
  const count = flat.match(/(\d{1,3}) of your top artists/i);
  if (count) out.sharedArtistCount = Number(count[1]);
  const song = flat.match(/played (.+?) by (.+?) more than/i);
  if (song) {
    out.sharedSongTitle = song[1].trim();
    out.sharedSongArtist = song[2].trim();
  }

  return out;
}

export function mergeParsed(a: ParsedTwin, b: ParsedTwin): ParsedTwin {
  const out: ParsedTwin = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (v !== undefined && v !== "") (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
