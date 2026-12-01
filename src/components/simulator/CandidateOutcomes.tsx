import type { CandidateSummary } from "@/lib/simulator-store";

// One row per candidate stake. Thin bar: 5th to 95th percentile. Thick bar:
// 25th to 75th. Dark tick: the median. Dashed line: the buy-in.
// The axis is log scale: equal distances mean equal multiplication.
export function CandidateOutcomes({
  candidates,
  buyIn,
  recommended,
}: {
  candidates: CandidateSummary[];
  buyIn: number;
  recommended: number;
}) {
  const W = 640;
  const left = 70;
  const right = 20;
  const rowH = 46;
  const top = 24;
  const H = top + rowH * candidates.length + 30;

  const vals = candidates
    .flatMap((c) => [c.p5, c.p95])
    .concat([buyIn])
    .filter((v) => v > 0);
  const lo = Math.log(Math.min(...vals) * 0.8);
  const hi = Math.log(Math.max(...vals) * 1.25);
  const pos = (v: number) =>
    left + ((Math.log(Math.max(v, 1e-9)) - lo) / (hi - lo)) * (W - left - right);
  const money = (v: number) => "$" + Math.round(v).toLocaleString("en-US");

  const ticks: number[] = [];
  for (let e = Math.ceil(lo / Math.LN10); e <= Math.floor(hi / Math.LN10); e++) {
    ticks.push(Math.pow(10, e));
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 w-full rounded-lg border border-line bg-white p-2"
      role="img"
      aria-label="For each candidate stake, the spread of simulated final balances, with the median marked."
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pos(t)} x2={pos(t)} y1={top - 6} y2={H - 26} stroke="#e5e7eb" />
          <text x={pos(t)} y={H - 10} fontSize="10" textAnchor="middle" fill="#6b7280">
            {money(t)}
          </text>
        </g>
      ))}
      <line
        x1={pos(buyIn)}
        x2={pos(buyIn)}
        y1={top - 6}
        y2={H - 26}
        stroke="#111827"
        strokeDasharray="4 3"
      />
      <text x={pos(buyIn)} y={top - 10} fontSize="10" textAnchor="middle" fill="#111827">
        buy-in
      </text>
      {candidates.map((c, i) => {
        const y = top + i * rowH + rowH / 2;
        const best = c.fraction === recommended;
        const color = best ? "#2563eb" : "#9ca3af";
        return (
          <g key={c.fraction}>
            <text
              x={left - 8}
              y={y + 4}
              fontSize="12"
              textAnchor="end"
              fontWeight={best ? 700 : 400}
              fill="#111827"
            >
              {Math.round(c.fraction * 100)}%
            </text>
            <line x1={pos(c.p5)} x2={pos(c.p95)} y1={y} y2={y} stroke={color} strokeWidth={2} />
            <line x1={pos(c.p25)} x2={pos(c.p75)} y1={y} y2={y} stroke={color} strokeWidth={10} />
            <line
              x1={pos(c.median)}
              x2={pos(c.median)}
              y1={y - 11}
              y2={y + 11}
              stroke="#111827"
              strokeWidth={3}
            />
            <title>{`${Math.round(c.fraction * 100)}% stake: median ${money(c.median)}, ${Math.round(c.probLoss * 100)}% end below buy-in`}</title>
          </g>
        );
      })}
    </svg>
  );
}
