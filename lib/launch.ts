export type LaunchStatus = { reveal_at: string; open: boolean; members: number };

export function formatReveal(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  });
}
