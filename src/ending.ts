import { Chess } from "chess.js";
import { playLine, type Step } from "./analyse";
import type { Line } from "./engine";

export interface Ending { steps: Step[]; result: "checkmate" | "draw" | "unfinished" }
const MAX_PLIES = 120, PLIES_PER_SEARCH = 2;
const positionKey = (fen: string): string => fen.split(" ").slice(0, 4).join(" ");

/** Plays the engine's best moves for both sides until the game ends. Null when stopped. */
export async function playOut(start: string, search: (fen: string) => Promise<Line[]>, wanted: () => boolean, onProgress: (plies: number) => void): Promise<Ending | null> {
  const steps: Step[] = [], seen = new Map<string, number>([[positionKey(start), 1]]);
  let fen = start;
  while (steps.length < MAX_PLIES) {
    const g = new Chess(fen);
    if (g.isCheckmate()) return { steps, result: "checkmate" };
    if (g.isDraw()) return { steps, result: "draw" };
    const best = (await search(fen)).at(0) ?? null;
    if (!wanted() || best === null) return null;
    const part = playLine(fen, best.pv, best.mate === null ? PLIES_PER_SEARCH : MAX_PLIES);
    if (!part.length) return { steps, result: "unfinished" };
    for (const s of part) {
      steps.push(s); fen = s.fen;
      const times = (seen.get(positionKey(fen)) ?? 0) + 1;
      seen.set(positionKey(fen), times);
      if (times === 3) return { steps, result: "draw" };
    }
    onProgress(steps.length);
  }
  return { steps, result: "unfinished" };
}
