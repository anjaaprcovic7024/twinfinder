import type { Card } from "@/lib/types";
import { Lineup } from "./Lineup";

function facts(card: Card) {
  return `${card.age_range.replace("-", "–")}, ${card.star_sign}, near ${card.area}`;
}

export function AnonCard({ card, kind, children }: { card: Card; kind: "twin" | "taste"; children?: React.ReactNode }) {
  const twin = kind === "twin" || card.twin_level > 0;

  return (
    <article className={`panel ${twin ? "twin-card" : ""}`}>
      <header className="mb-4">
        {twin ? (
          <h3 className="poster text-3xl">
            {card.twin_level === 2 ? "Almost certainly your twin" : "Could be your twin"}
          </h3>
        ) : (
          <h3 className="flex items-baseline gap-2">
            <span className="poster text-4xl text-fern">{card.score}%</span>
            <span className="text-sm text-muted">taste match</span>
          </h3>
        )}
        <p className="mt-1 text-sm text-muted">{facts(card)}</p>
      </header>

      {card.shared_artists.length > 0 && <Lineup artists={card.shared_artists} />}

      {card.shared_tracks.length > 0 && (
        <p className="mt-3 text-sm">
          <span className="text-muted">Both had on repeat: </span>
          {card.shared_tracks.map((t) => t.replace(" - ", " by ")).join(", ")}
        </p>
      )}

      {twin && card.twin_level === 2 && (
        <p className="mt-3 text-sm text-muted">Both twin slides line up, down to the shared song or artist count.</p>
      )}

      {children && <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">{children}</div>}
    </article>
  );
}
