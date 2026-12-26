import { loadGame, review } from "./analyse";
import type { Line } from "./engine";
import { allBrilliant, brilliantMoves, sacrifices } from "./idea";

export interface Scan { played: number; missed: number; blunders: number }
export type Filter = "all" | "played" | "missed" | "blunders" | "clean";
export const SCAN_NODES = 60_000;
const KEY = "scans-2", KEEP = 200;

/** A quick look at one side of a game. The full review searches deeper and can disagree. Null when stopped. */
export async function scanGame(pgn: string, side: "w" | "b", search: (fen: string, only: string[]) => Promise<Line[]>, wanted: () => boolean): Promise<Scan | null> {
  const g = loadGame(pgn);
  const positions = await Promise.all(g.fens.map(async (fen) => ({ fen, lines: await search(fen, []) })));
  if (!wanted()) return null;
  const mine = review(g.moves, positions).filter((m) => m.color === side);
  const missed = await Promise.all(mine.filter((m) => m.rating !== "brilliant").map(async (m) => {
    const { lines } = positions[m.ply - 1], other = (o: { san: string }) => o.san !== m.san;
    if (allBrilliant(m.before, lines, []).some(other)) return true;
    const tries = sacrifices(m.before);
    return tries.length > 0 && brilliantMoves(m.before, lines[0], await search(m.before, tries)).some(other);
  }));
  if (!wanted()) return null;
  return {
    played: mine.filter((m) => m.rating === "brilliant").length,
    missed: missed.filter(Boolean).length,
    blunders: mine.filter((m) => m.rating === "blunder").length,
  };
}

export function matches(scan: Scan | null, filter: Filter): boolean {
  if (filter === "all") return true;
  if (scan === null) return false;
  return filter === "clean" ? scan.blunders === 0 : scan[filter] > 0;
}

const isScan = (v: unknown): v is Scan => typeof v === "object" && v !== null && "played" in v && "missed" in v && "blunders" in v
  && typeof v.played === "number" && typeof v.missed === "number" && typeof v.blunders === "number";

export function loadScans(): Record<string, Scan> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof saved === "object" && saved !== null ? Object.fromEntries(Object.entries(saved).filter((e): e is [string, Scan] => isScan(e[1]))) : {};
  } catch { return {}; }
}
export function saveScans(scans: Record<string, Scan>) {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(scans).slice(-KEEP)))); } catch { /* private mode */ }
}
