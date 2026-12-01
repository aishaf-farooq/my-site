import { RUNS, draw, seededRandom, type CapstoneProbe } from "@/lib/capstone-helpers";

// One run of the recipe for Patrick's two shops (staffing domain).
// Each shop's average (with and without Patrick) is drawn ONCE per quarter.
// Then every working day draws that day's cars around those averages.
export function simulateRun(probe: CapstoneProbe, rand: () => number): Record<string, number> | null {
  const days = Number(probe.scenario.params.periodLength);

  // Each shop's average, with and without Patrick: drawn once per quarter.
  const avg1With = draw(probe, rand, "avg-shop-1-with");
  const avg1Without = draw(probe, rand, "avg-shop-1-without");
  const avg2With = draw(probe, rand, "avg-shop-2-with");
  const avg2Without = draw(probe, rand, "avg-shop-2-without");

  // Every working day: if Patrick is at Shop 1, Shop 1 has him and Shop 2
  // does not, and the other way around.
  let total1 = 0;
  let total2 = 0;
  for (let d = 0; d < days; d++) {
    total1 += draw(probe, rand, "cars-shop-1-with", avg1With) + draw(probe, rand, "cars-shop-2-without", avg2Without);
    total2 += draw(probe, rand, "cars-shop-2-with", avg2With) + draw(probe, rand, "cars-shop-1-without", avg1Without);
  }

  return { "shop-1": total1, "shop-2": total2 };
}

/**
 * Runs the recipe RUNS times and returns every option's list of results.
 * Seeded with the probe id, so the same problem always gives the same lists.
 */
export function simulateAll(probe: CapstoneProbe): Record<string, number[]> | null {
  const rand = seededRandom(probe.probeId);
  const results: Record<string, number[]> = {};
  for (const c of probe.candidates) results[c.id] = [];
  for (let i = 0; i < RUNS; i++) {
    const run = simulateRun(probe, rand);
    if (run === null) return null;
    for (const c of probe.candidates) {
      const v = run[c.id];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        throw new Error(`simulateRun() gave no number for ${c.id} (Step 4b of the build guide)`);
      }
      results[c.id].push(v);
    }
  }
  return results;
}
