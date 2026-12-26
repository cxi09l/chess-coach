import { Chess, type Square } from "chess.js";
import type { Reviewed } from "./analyse";
export interface Arrow { from: string; to: string; kind: "reply" | "better" }
const V: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/**
 * Pieces (not pawns) attacked while undefended, or attacked by something cheaper.
 * A quick look at the board only: it ignores pins and deeper tactics.
 */
export function loosePieces(fen: string): Square[] {
  const g = new Chess(fen), out: Square[] = [];
  for (const row of g.board()) for (const c of row) {
    if (!c || c.type === "p" || c.type === "k") continue;
    const foe = c.color === "w" ? "b" : "w";
    const attackers = g.attackers(c.square, foe);
    if (!attackers.length) continue;
    const defended = g.attackers(c.square, c.color).length > 0;
    const cheapest = Math.min(...attackers.map((s: Square) => V[g.get(s)!.type]));
    if (!defended || cheapest < V[c.type]) out.push(c.square);
  }
  return out;
}

export function arrowsFor(m: Reviewed): Arrow[] {
  const out: Arrow[] = [];
  if (m.reply[0]) out.push({ from: m.reply[0].from, to: m.reply[0].to, kind: "reply" });
  const best = m.options[0]?.steps[0];
  if (m.loss >= 2 && m.rating !== "book" && best) out.push({ from: best.from, to: best.to, kind: "better" });
  return out;
}
