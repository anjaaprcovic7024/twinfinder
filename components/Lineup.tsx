// Shared artists set like a festival lineup: the top one biggest.
function Row({ names, className }: { names: string[]; className: string }) {
  return (
    <p className={`mt-1 flex flex-wrap items-baseline gap-x-2 ${className}`}>
      {names.map((a, i) => (
        <span key={a} className="inline-flex items-baseline gap-x-2">
          <span>{a}</span>
          {i < names.length - 1 && <span aria-hidden className="opacity-40">/</span>}
        </span>
      ))}
    </p>
  );
}

export function Lineup({ artists }: { artists: string[] }) {
  if (!artists.length) return null;
  const [head, ...rest] = artists;
  return (
    <div className="poster break-words">
      <p className="text-4xl">{head}</p>
      {rest.length > 0 && <Row names={rest.slice(0, 3)} className="text-2xl" />}
      {rest.length > 3 && <Row names={rest.slice(3)} className="text-lg font-bold opacity-80" />}
    </div>
  );
}
