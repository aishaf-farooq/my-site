import { ComingSoon } from "@/components/ComingSoon";
import { loadLatest } from "@/lib/capstone-store";
import { simulateAll } from "@/lib/capstone-simulate";
import { summarize, type CapstoneProbe, type Outcome } from "@/lib/capstone-helpers";

export const metadata = { title: "Capstone: where should Patrick work next quarter?" };

// Never cache: the grader reads the numbers on this page and compares them
// with the answer the API just gave.
export const dynamic = "force-dynamic";

const n0 = (v: number) => Math.round(v).toLocaleString("en-US");
const inHundred = (p: number) => `${Math.round(p * 100)} in 100`;

// Short names for the recipe boxes: [line 1, line 2].
const SHORT: Record<string, [string, string]> = {
  "avg-shop-1-with": ["Shop 1 average", "with Patrick"],
  "avg-shop-1-without": ["Shop 1 average", "without Patrick"],
  "avg-shop-2-with": ["Shop 2 average", "with Patrick"],
  "avg-shop-2-without": ["Shop 2 average", "without Patrick"],
  "cars-shop-1-with": ["Shop 1 cars in a day", "with Patrick"],
  "cars-shop-1-without": ["Shop 1 cars in a day", "without Patrick"],
  "cars-shop-2-with": ["Shop 2 cars in a day", "with Patrick"],
  "cars-shop-2-without": ["Shop 2 cars in a day", "without Patrick"],
  "total-shop-1": ["Quarter total if he", "works at Shop 1"],
  "total-shop-2": ["Quarter total if he", "works at Shop 2"],
};
// Left to right, so that no arrows cross.
const TOP_ORDER = ["avg-shop-1-with", "avg-shop-2-without", "avg-shop-1-without", "avg-shop-2-with"];
const MID_ORDER = ["cars-shop-1-with", "cars-shop-2-without", "cars-shop-1-without", "cars-shop-2-with"];

/** Two histograms on one scale, with the reader's limit marked. */
function OutcomeChart({
  probe,
  results,
  chosen,
}: {
  probe: CapstoneProbe;
  results: Record<string, number[]>;
  chosen: string;
}) {
  const W = 720;
  const left = 70;
  const right = 20;
  const panelH = 120;
  const top = 30;
  const H = top + panelH * 2 + 50;
  const all = Object.values(results).flat();
  const lo = Math.min(...all, probe.limit.atLeast);
  const hi = Math.max(...all, probe.limit.atLeast);
  const bins = 40;
  const step = (hi - lo) / bins;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  const counts = probe.candidates.map((c) => {
    const k = new Array(bins).fill(0);
    for (const v of results[c.id]) k[Math.min(bins - 1, Math.floor((v - lo) / step))]++;
    return k;
  });
  const maxCount = Math.max(...counts.flat());
  const limitX = x(probe.limit.atLeast);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label="How many cars each plan fixes in 10,000 simulated quarters, with your target marked"
      className="mt-3 rounded-lg border border-line bg-white p-2">
      {probe.candidates.map((c, i) => {
        const y0 = top + i * (panelH + 10) + panelH;
        const isChosen = c.id === chosen;
        return (
          <g key={c.id}>
            <text x={left - 8} y={y0 - panelH / 2} fontSize="12" textAnchor="end" fill="#111827"
              fontWeight={isChosen ? 700 : 400}>
              {c.label}
            </text>
            {counts[i].map((k, b) => {
              const h = (k / maxCount) * (panelH - 14);
              const binStart = lo + b * step;
              const short = binStart + step <= probe.limit.atLeast;
              return (
                <rect key={b} x={x(binStart)} y={y0 - h} width={Math.max(1, x(binStart + step) - x(binStart) - 1)}
                  height={h} fill={short ? "#dc2626" : isChosen ? "#2563eb" : "#9ca3af"} />
              );
            })}
            <line x1={left} x2={W - right} y1={y0} y2={y0} stroke="#6b7280" />
          </g>
        );
      })}
      <line x1={limitX} x2={limitX} y1={top - 8} y2={H - 44} stroke="#111827" strokeDasharray="5 4" strokeWidth={2} />
      <text x={limitX} y={top - 12} fontSize="12" textAnchor="middle" fill="#111827" fontWeight={700}>
        Your target: {n0(probe.limit.atLeast)} cars
      </text>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <text key={t} x={x(lo + t * (hi - lo))} y={H - 26} fontSize="11" textAnchor="middle" fill="#6b7280">
          {n0(lo + t * (hi - lo))}
        </text>
      ))}
      <text x={(left + W - right) / 2} y={H - 8} fontSize="12" textAnchor="middle" fill="#111827">
        Cars fixed in the quarter (red = below your target)
      </text>
    </svg>
  );
}

/** Every history row as one dot, grouped by shop and by whether Patrick was there. */
function HistoryChart({ probe }: { probe: CapstoneProbe }) {
  const rows = probe.history;
  const shopOf = (r: Record<string, number | string>) => String(r.shop).replace(/\D/g, "") || String(r.shop);
  const groups = Array.from(
    new Set(rows.map((r) => `${shopOf(r)}|${Number(r.patrick) === 1 ? 1 : 0}`))
  ).sort();
  const W = 720;
  const left = 190;
  const right = 20;
  const rowH = 52;
  const top = 14;
  const H = top + rowH * groups.length + 44;
  const cars = rows.map((r) => Number(r.cars));
  const lo = Math.min(...cars) - 1;
  const hi = Math.max(...cars) + 1;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  const label = (g: string) => {
    const [s, p] = g.split("|");
    return `Shop ${s}, ${p === "1" ? "Patrick there" : "Patrick away"}`;
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
      aria-label="Cars fixed on every past day, by shop and by whether Patrick was there"
      className="mt-3 rounded-lg border border-line bg-white p-2">
      {groups.map((g, gi) => {
        const cy = top + gi * rowH + rowH / 2;
        const members = rows.filter((r) => `${shopOf(r)}|${Number(r.patrick) === 1 ? 1 : 0}` === g);
        const mean = members.reduce((a, r) => a + Number(r.cars), 0) / members.length;
        return (
          <g key={g}>
            <text x={left - 10} y={cy - 3} fontSize="12" textAnchor="end" fill="#111827">{label(g)}</text>
            <text x={left - 10} y={cy + 11} fontSize="10" textAnchor="end" fill="#6b7280">{members.length} days</text>
            <line x1={left} x2={W - right} y1={cy} y2={cy} stroke="#e5e7eb" />
            {members.map((r, i) => (
              <circle key={i} cx={x(Number(r.cars))} cy={cy + (((i * 37) % 21) - 10)} r={3.5}
                fill={Number(r.patrick) === 1 ? "#2563eb" : "#9ca3af"} fillOpacity={0.8} />
            ))}
            <line x1={x(mean)} x2={x(mean)} y1={cy - 14} y2={cy + 14} stroke="#111827" strokeWidth={3} />
          </g>
        );
      })}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <text key={t} x={x(lo + t * (hi - lo))} y={H - 22} fontSize="11" textAnchor="middle" fill="#6b7280">
          {Math.round(lo + t * (hi - lo))}
        </text>
      ))}
      <text x={(left + W - right) / 2} y={H - 6} fontSize="12" textAnchor="middle" fill="#111827">
        Cars fixed in one day (dark tick = group average)
      </text>
    </svg>
  );
}

/** The recipe as boxes and arrows, in three rows. */
function RecipeDiagram({ probe }: { probe: CapstoneProbe }) {
  const nodes = probe.dag.nodes;
  const W = 760;
  const bw = 150;
  const bh = 46;
  const rowY = { once: 24, mid: 140, result: 256 };
  const H = 330;
  const byRepeat = (r: string) => nodes.filter((n) => (r === "mid" ? n.repeat === "daily" || n.repeat === "weekly" : n.repeat === r));
  const order = (list: typeof nodes, pref: string[]) =>
    pref.length ? [...list].sort((a, b) => pref.indexOf(a.id) - pref.indexOf(b.id)) : list;
  const pos: Record<string, { cx: number; y: number }> = {};
  const place = (list: typeof nodes, y: number) =>
    list.forEach((n, i) => (pos[n.id] = { cx: ((i + 0.5) * W) / list.length, y }));
  place(order(byRepeat("once"), TOP_ORDER), rowY.once);
  place(order(byRepeat("mid"), MID_ORDER), rowY.mid);
  // A result sits under the nodes that feed it.
  for (const n of byRepeat("result")) {
    const parents = probe.dag.edges.filter(([, to]) => to === n.id).map(([from]) => pos[from]?.cx ?? W / 2);
    pos[n.id] = { cx: parents.reduce((a, b) => a + b, 0) / Math.max(1, parents.length), y: rowY.result };
  }
  const num = (id: string) => nodes.findIndex((n) => n.id === id) + 1;

  return (
    <div data-capstone="dag" data-nodes={nodes.length}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
        aria-label="How a simulated quarter is built, from the uncertain averages down to the quarter totals"
        className="mt-3 rounded-lg border border-line bg-white p-2">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#374151" />
          </marker>
        </defs>
        <text x={6} y={14} fontSize="11" fill="#6b7280">Averages we are unsure about (drawn once per quarter)</text>
        <text x={6} y={130} fontSize="11" fill="#6b7280">One day (drawn every working day)</text>
        <text x={6} y={246} fontSize="11" fill="#6b7280">What Patrick cares about</text>
        {probe.dag.edges.map(([from, to], i) => {
          const a = pos[from];
          const b = pos[to];
          if (!a || !b) return null;
          return (
            <line key={i} x1={a.cx} y1={a.y + bh} x2={b.cx} y2={b.y - 2} stroke="#374151" strokeWidth={1.5} markerEnd="url(#arrow)" />
          );
        })}
        {nodes.map((n) => {
          const p = pos[n.id];
          const [l1, l2] = SHORT[n.id] ?? [n.id, ""];
          return (
            <g key={n.id}>
              <rect x={p.cx - bw / 2} y={p.y} width={bw} height={bh} rx={8}
                fill={n.repeat === "result" ? "#fef9c3" : "#eff6ff"} stroke="#374151" />
              <text x={p.cx} y={p.y + 19} fontSize="11" textAnchor="middle" fill="#111827">{num(n.id)}. {l1}</text>
              <text x={p.cx} y={p.y + 34} fontSize="11" textAnchor="middle" fill="#111827">{l2}</text>
            </g>
          );
        })}
      </svg>
      <ol className="mt-3 list-decimal space-y-1 pl-6 text-sm text-muted">
        {nodes.map((n) => (
          <li key={n.id}>{n.plain}</li>
        ))}
      </ol>
    </div>
  );
}

export default async function CapstonePage() {
  const latest = await loadLatest();
  if (!latest) {
    return (
      <ComingSoon
        lane={5}
        title="Capstone"
        description="A one-page decision report. It appears once your problem has been answered."
      />
    );
  }
  const { probe, answer } = latest;
  const results = simulateAll(probe);
  if (!results) return null;

  const outcomes: Record<string, Outcome> = {};
  for (const c of probe.candidates) outcomes[c.id] = summarize(results[c.id], probe.limit.atLeast);

  const chosen = probe.candidates.find((c) => c.id === answer.action)!;
  const other = probe.candidates.find((c) => c.id !== answer.action)!;
  const mine = outcomes[chosen.id];
  const theirs = outcomes[other.id];
  const limitText = n0(probe.limit.atLeast);
  const allowedShort = inHundred(probe.limit.maxChance);

  // The averages that rest on the fewest past days.
  const thin = probe.dag.nodes
    .filter((n) => typeof n.basedOn === "number")
    .sort((a, b) => Number(a.basedOn) - Number(b.basedOn))[0];

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Report for Patrick · next quarter (60 working days)
      </p>

      <h1 className="mt-3 text-4xl font-bold">Work at {chosen.label} next quarter</h1>
      <p data-capstone="recommendation" className="mt-4 max-w-prose text-lg">
        I recommend working at {chosen.label} every day next quarter. In a usual quarter, both shops together fix about{" "}
        {n0(mine.typical)} cars, but in {inHundred(mine.chanceShort)} quarters the total falls below your target of{" "}
        {limitText}.
      </p>
      <p className="mt-2 text-sm text-muted">
        Plan: <strong data-capstone="action">{answer.action}</strong> · typical quarter:{" "}
        <strong data-capstone="typical-result">{n0(mine.typical)}</strong> cars · quarters below target:{" "}
        <strong data-capstone="chance-short">{inHundred(mine.chanceShort)}</strong>
      </p>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Why {chosen.label} and not {other.label}</h2>
        <p className="mt-2 max-w-prose text-muted">
          Your limit is to fall short of {limitText} cars in no more than {allowedShort} quarters.{" "}
          {chosen.label} falls short of that target in {inHundred(mine.chanceShort)} quarters.{" "}
          {other.label} falls short in {inHundred(theirs.chanceShort)} quarters
          {theirs.chanceShort > probe.limit.maxChance ? ", which is above your limit" : ""}.
          {theirs.typical > mine.typical
            ? ` ${other.label} usually fixes more cars in a quarter (${n0(theirs.typical)} cars against ${n0(mine.typical)}), so choosing this option means giving up some cars in a usual quarter to stay within your limit.`
            : ` ${chosen.label} also usually fixes more cars in a quarter (${n0(mine.typical)} cars against ${n0(theirs.typical)}).`}
        </p>
        <h3 className="mt-3 text-lg font-semibold">
          {chosen.label} misses {limitText} cars in {inHundred(mine.chanceShort)} quarters; {other.label} misses
          it in {inHundred(theirs.chanceShort)}
        </h3>
        <div data-capstone="outcome-chart">
          <OutcomeChart probe={probe} results={results} chosen={chosen.id} />
        </div>
        <p className="mt-2 text-sm text-muted">
          Each chart represents 10,000 possible quarters. Taller bars show the car totals that came up more often.
        </p>
      </section>

      <section className="mt-10" data-capstone="uncertainty">
        <h2 className="text-2xl font-bold">How sure can you be?</h2>
        <p className="mt-2 max-w-prose text-muted">
          In most quarters (9 out of 10), {chosen.label} fixes between {n0(mine.low)} and {n0(mine.high)} cars.{" "}
          {other.label} fixes between {n0(theirs.low)} and {n0(theirs.high)}. In the same simulated quarter,{" "}
          {chosen.label} fixes more cars than {other.label} {inHundred(answer.chanceActionBeatsOther)} times. So, this result is not guaranteed.
        </p>
        {thin ? (
          <p className="mt-2 max-w-prose text-muted">
            The estimate with the least history behind it is: {thin.plain.replace(/\.? ?Based on.*$/, "")}. It is based on just{" "}
            {thin.basedOn} past days, so the real result may be a few cars above or below what the past data suggests. More days with you at the shop would make this estimate more reliable and could change the recommendation.
          </p>
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">What the history shows</h2>
        {thin ? (
          <h3 className="mt-3 text-lg font-semibold">
            {probe.history.length} past days, but one key average rests on only {thin.basedOn} of them
          </h3>
        ) : null}
        <div data-capstone="all-data-chart" data-points={probe.history.length}>
          <HistoryChart probe={probe} />
        </div>
        <p className="mt-2 text-sm text-muted">
          Each dot represents one day from the past ({probe.history.length} days total). Blue marks the days Patrick worked there.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">How the numbers were made</h2>
        <p className="mt-2 max-w-prose text-muted">
          For each quarter, the model first chooses values for the four averages. It then works through 60 working days, estimates the cars fixed at both shops, and adds them together. This process is repeated 10,000 times for each plan.
        </p>
        <RecipeDiagram probe={probe} />
      </section>

    </main>
  );
}
