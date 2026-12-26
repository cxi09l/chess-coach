import type { Step } from "./analyse";

export interface Variation { key: string; start: string; steps: Step[]; at: number }

export const variationFen = (v: Variation): string => v.steps.at(v.at - 1)?.fen ?? v.start;
export const previousFen = (v: Variation): string => (v.at > 1 ? v.steps.at(v.at - 2)?.fen ?? v.start : v.start);

/** Adds moves after the one on the board. Later moves of the old line are replaced. */
export function branch(v: Variation | null, start: string, steps: Step[], key: string): Variation {
  if (v === null) return { key, start, steps, at: 1 };
  return { key, start: v.start, steps: [...v.steps.slice(0, v.at), ...steps], at: v.at + 1 };
}

export function tryMove(v: Variation | null, start: string, step: Step): Variation {
  const next = v === null ? null : v.steps.at(v.at) ?? null;
  if (v !== null && next !== null && next.san === step.san) return { ...v, at: v.at + 1 };
  return branch(v, start, [step], "mine");
}

/** Null means the variation was left. */
export function walk(v: Variation, by: 1 | -1): Variation | null {
  const at = v.at + by;
  if (at < 1) return null;
  return at > v.steps.length ? v : { ...v, at };
}
