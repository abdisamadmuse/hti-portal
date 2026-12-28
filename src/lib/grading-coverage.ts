import type { GradingCoverage, GradingScaleInput } from "@/types/exam-results";

// Grade boundaries are inclusive and percentages are rounded to hundredths.
export function gradingCoverage(
  rows: Pick<GradingScaleInput, "minimumPercentage" | "maximumPercentage" | "isActive">[],
): GradingCoverage {
  const changes = new Map<number, number>([
    [0, 0],
    [10001, 0],
  ]);
  for (const row of rows) {
    if (!row.isActive) continue;
    const first = Math.round(Number(row.minimumPercentage) * 100);
    const after = Math.round(Number(row.maximumPercentage) * 100) + 1;
    changes.set(first, (changes.get(first) ?? 0) + 1);
    changes.set(after, (changes.get(after) ?? 0) - 1);
  }
  const result: GradingCoverage = { complete: true, gaps: [], overlaps: [] };
  let start = 0,
    count = 0;
  for (const n of [...changes.keys()].sort((a, b) => a - b)) {
    if (n > start && count !== 1) {
      result.complete = false;
      const ranges = count === 0 ? result.gaps : result.overlaps;
      const last = ranges.at(-1);
      if (last && Math.round(last.to * 100) + 1 === start) last.to = (n - 1) / 100;
      else ranges.push({ from: start / 100, to: (n - 1) / 100 });
    }
    count += changes.get(n)!;
    start = n;
  }
  return result;
}
export const ranges = (items: GradingCoverage["gaps"]) =>
  items.map(({ from, to }) => (from === to ? from + "%" : from + "% – " + to + "%")).join(", ");
