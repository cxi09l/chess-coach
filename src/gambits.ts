import { Chess } from "chess.js";
import type { Step } from "./analyse";
import DATA from "./gambits.json";

export interface Gambit { id: string; name: string; side: "w" | "b"; steps: Step[]; text: string }

function read(moves: string): Step[] {
  const g = new Chess();
  return moves.split(" ").map((san) => { const m = g.move(san); return { san: m.san, from: m.from, to: m.to, fen: m.after }; });
}
export const numbered = (steps: Step[]): string => steps.map((s, i) => (i % 2 ? s.san : `${i / 2 + 1}. ${s.san}`)).join(" ");

export const GAMBITS: Gambit[] = DATA.map((g) => {
  const steps = read(g.moves);
  return { id: g.id, name: g.name, side: g.side === "b" ? "b" : "w", steps, text: numbered(steps) };
});
/** Reads "#play" or "#play=vienna-gambit". Null when the address does not ask for a game. */
export function playLink(hash: string): { gambit: Gambit | null } | null {
  const m = /^#play(?:=([a-z-]+))?$/.exec(hash);
  return m === null ? null : { gambit: GAMBITS.find((g) => g.id === m.at(1)) ?? null };
}
