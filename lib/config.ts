// Rename the app in one place.
export const APP_NAME = "Twinfinder";
export const APP_TAGLINE = "Find the stranger with your exact music taste.";

export const LISTEN_TIMES = [
  "Early morning",
  "Morning",
  "Afternoon",
  "Early evening",
  "Evening",
  "Late night",
] as const;

export const PLATFORMS = [
  { key: "instagram", label: "Instagram", prefix: "@" },
  { key: "tiktok", label: "TikTok", prefix: "@" },
  { key: "discord", label: "Discord", prefix: "" },
  { key: "x", label: "X", prefix: "@" },
  { key: "other", label: "Other", prefix: "" },
] as const;
