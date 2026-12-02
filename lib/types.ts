export type Card = {
  age_range: string;
  area: string;
  star_sign: string;
  twin_level: 0 | 1 | 2;
  score: number;
  shared_artists: string[];
  shared_tracks: string[];
};

export type Suggestion = { user_key: string; kind: "twin" | "taste"; card: Card };
export type InboxItem = { id: string; kind: "twin" | "taste"; created_at: string; expires_at: string; card: Card };
export type OutgoingItem = { id: string; kind: "twin" | "taste"; created_at: string; status: "pending" | "accepted" | "expired"; card: Card };
export type Match = {
  connection_id: string;
  user_key: string;
  kind: "twin" | "taste";
  matched_at: string;
  card: Card;
  handles: Record<string, string>;
};

export type Place = { name: string; country: string; admin1?: string; lat: number; lon: number };
