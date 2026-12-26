import type { Reviewed } from "./analyse";
export interface Puzzle { fen: string; side: "w" | "b"; answers: string[]; line: string[]; played: string; game: string; streak: number; due: number }
const KEY = "puzzles", DAY = 86_400_000, GAPS = [1, 3, 7];

/** Mistakes with a clear answer. Skipped when all three engine options are about equal. */
export function fromReview(moves: Reviewed[], side: "w" | "b", game: string): Puzzle[] {
  return moves.filter((m) => m.color === side && m.loss >= 10 && m.options.length > 0 && !(m.options.length > 2 && m.options.every((o) => o.loss < 5)))
    .map((m) => ({ fen: m.before, side, answers: m.options.filter((o) => o.loss < 5 && !o.played).map((o) => o.san), line: m.bestLine, played: m.san, game, streak: 0, due: 0 }))
    .filter((p) => p.answers.length);
}
export function load(): Puzzle[] { try { const p = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(p) ? p : []; } catch { return []; } }
export function save(p: Puzzle[]) { try { localStorage.setItem(KEY, JSON.stringify(p.slice(-300))); } catch { /* private mode */ } }
export function add(fresh: Puzzle[]) {
  const all = load(), known = new Set(all.map((p) => p.fen));
  save([...all, ...fresh.filter((p) => !known.has(p.fen))]);
}
/** Solved cleanly: comes back after 1, 3, then 7 days, then retires. A miss makes it due again today. Early clean solves do not count. */
export function grade(list: Puzzle[], fen: string, clean: boolean, now = Date.now()): Puzzle[] {
  return list.flatMap((p) => {
    if (p.fen !== fen) return [p];
    if (!clean) return [{ ...p, streak: 0, due: now }];
    if (p.due > now) return [p];
    return p.streak >= GAPS.length ? [] : [{ ...p, streak: p.streak + 1, due: now + GAPS[p.streak] * DAY }];
  });
}
export const due = (list: Puzzle[], now = Date.now()) => list.filter((p) => p.due <= now);
