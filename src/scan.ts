import { loadGame, review, type Position } from "./analyse";
import type { Line } from "./engine";
import { allBrilliant, brilliantMoves, sacrifices } from "./idea";

export interface Scan { played: number; missed: number; blunders: number }
export type Filter = "all" | "played" | "missed" | "blunders" | "clean";
export const SCAN_NODES = 60_000;
const KEY = "scans-2", KEEP = 200;

type Side = "w" | "b";
/** A position where a sacrifice may still be missed, and the moves the engine must test. */
export interface Open { fen: string; san: string; best: Line; tries: string[] }
export interface FirstPass { played: number; missed: number; blunders: number; open: Open[] }
export type Tested = Open & { lines: Line[] };
export interface Compute { first: (pgn: string, side: Side, positions: Position[]) => Promise<FirstPass>; second: (tested: Tested[]) => Promise<number> }
export type Task = { id: number; kind: "first"; pgn: string; side: Side; positions: Position[] } | { id: number; kind: "second"; tested: Tested[] };
export type Reply = { id: number; kind: "first"; value: FirstPass } | { id: number; kind: "second"; value: number } | { id: number; kind: "error"; message: string };

export function firstPass(pgn: string, side: Side, positions: Position[]): FirstPass {
  const mine = review(loadGame(pgn).moves, positions).filter((m) => m.color === side), open: Open[] = [];
  let missed = 0;
  for (const m of mine) {
    const { lines } = positions[m.ply - 1];
    if (m.rating === "brilliant") continue;
    if (allBrilliant(m.before, lines, []).some((o) => o.san !== m.san)) { missed++; continue; }
    const tries = sacrifices(m.before);
    if (tries.length) open.push({ fen: m.before, san: m.san, best: lines[0], tries });
  }
  return { played: mine.filter((m) => m.rating === "brilliant").length, missed, blunders: mine.filter((m) => m.rating === "blunder").length, open };
}
export const secondPass = (tested: Tested[]): number => tested.filter((t) => brilliantMoves(t.fen, t.best, t.lines).some((o) => o.san !== t.san)).length;
export const direct: Compute = { first: async (pgn, side, positions) => firstPass(pgn, side, positions), second: async (tested) => secondPass(tested) };

/** A quick look at one side of a game. The full review searches deeper and can disagree. Null when stopped. */
export async function scanGame(pgn: string, side: Side, search: (fen: string, only: string[]) => Promise<Line[]>, wanted: () => boolean, compute: Compute): Promise<Scan | null> {
  const positions = await Promise.all(loadGame(pgn).fens.map(async (fen) => ({ fen, lines: await search(fen, []) })));
  if (!wanted()) return null;
  const { open, ...counts } = await compute.first(pgn, side, positions);
  const tested = await Promise.all(open.map(async (o) => ({ ...o, lines: await search(o.fen, o.tries) })));
  if (!wanted()) return null;
  return { ...counts, missed: counts.missed + (await compute.second(tested)) };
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
