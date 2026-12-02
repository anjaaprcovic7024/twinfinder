import type { Place } from "./types";

// Open-Meteo's free geocoding API: no key, CORS enabled.
export async function searchPlaces(query: string): Promise<Place[]> {
  const [name, countryHint] = query.split(",").map((s) => s.trim());
  if (!name || name.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=8&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  let places: Place[] = (data.results ?? []).map((r: Record<string, unknown>) => ({
    name: r.name as string,
    country: (r.country as string) ?? "",
    admin1: r.admin1 as string | undefined,
    lat: r.latitude as number,
    lon: r.longitude as number,
  }));
  if (countryHint) {
    const hinted = places.filter((p) => p.country.toLowerCase().startsWith(countryHint.toLowerCase()));
    if (hinted.length) places = hinted;
  }
  return places;
}
