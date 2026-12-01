import type { CausalitySummary } from "@/lib/causality-store";

// Three rows: all the data (naive), then each level of Z. Open circle: the
// X = 0 average. Filled circle: the X = 1 average. The bar between them is
// the gap. All rows share one axis.
export function StratifiedComparison({
  summary,
  x0,
  x1,
  yLabel,
}: {
  summary: CausalitySummary;
  x0: string;
  x1: string;
  yLabel: string;
}) {
  const W = 640;
  const left = 150;
  const right = 130;
  const rowH = 62;
  const top = 34;
  const H = top + rowH * summary.groups.length + 24;

  const vals = summary.groups.flatMap((g) => [g.mean0, g.mean1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = Math.max((max - min) * 0.25, 0.5);
  const lo = min - pad;
  const hi = max + pad;
  const pos = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  const fmt = (v: number) => v.toFixed(2);
  const sign = (v: number) => (v >= 0 ? "+" : "") + v.toFixed(2);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 w-full rounded-lg border border-line bg-white p-2"
      role="img"
      aria-label={`Average ${yLabel} for ${x0} and ${x1}, over all the data and within each level of the third variable.`}
    >
      <circle cx={left} cy={14} r={6} fill="none" stroke="#111827" strokeWidth={2} />
      <text x={left + 12} y={18} fontSize="11" fill="#111827">
        {x0} (x = 0)
      </text>
      <circle cx={left + 150} cy={14} r={6} fill="#2563eb" />
      <text x={left + 162} y={18} fontSize="11" fill="#111827">
        {x1} (x = 1)
      </text>
      {summary.groups.map((g, i) => {
        const y = top + i * rowH + rowH / 2;
        const gap = g.mean1 - g.mean0;
        return (
          <g key={g.label}>
            <text x={left - 12} y={y - 2} fontSize="12" textAnchor="end" fontWeight={i === 0 ? 700 : 400} fill="#111827">
              {g.label}
            </text>
            <text x={left - 12} y={y + 12} fontSize="10" textAnchor="end" fill="#6b7280">
              {g.n0 + g.n1} rows
            </text>
            <line x1={pos(g.mean0)} x2={pos(g.mean1)} y1={y} y2={y} stroke="#9ca3af" strokeWidth={4} />
            <circle cx={pos(g.mean0)} cy={y} r={7} fill="white" stroke="#111827" strokeWidth={2}>
              <title>{`${x0}: ${g.n0} rows, average ${fmt(g.mean0)}`}</title>
            </circle>
            <circle cx={pos(g.mean1)} cy={y} r={7} fill="#2563eb">
              <title>{`${x1}: ${g.n1} rows, average ${fmt(g.mean1)}`}</title>
            </circle>
            <text x={W - right + 14} y={y + 4} fontSize="12" fill="#111827">
              gap {sign(gap)}
            </text>
          </g>
        );
      })}
      <text x={left} y={H - 6} fontSize="10" fill="#6b7280">
        Average {yLabel}: {fmt(lo)} to {fmt(hi)}
      </text>
    </svg>
  );
}
