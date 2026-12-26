import { Chess, type Move } from "chess.js";
import type { Line } from "./engine";

export type Rating = "book" | "brilliant" | "great" | "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "miss" | "blunder";
export interface Step { san: string; from: string; to: string; fen: string }
/** One candidate move and how play could continue. */
export interface Option { san: string; cp: number; mate: number | null; loss: number; played: boolean; steps: Step[] }
export interface Reviewed {
  ply: number; label: string; san: string; from: string; to: string; color: "w" | "b"; fen: string;
  cp: number; mate: number | null; loss: number; rating: Rating;
  best: string; bestLine: string[]; replyLine: string[];
  hung: string | null; missedCapture: string | null;
  before: string; options: Option[]; reply: Step[];
  /** The piece a brilliant move gives up. */
  sacrificed: string | null;
  /** Counts moves with the same rating, so the coach does not repeat a line. */
  nth: number;
}
export interface Position { fen: string; lines: Line[] }

export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** White's winning chances, 0 to 100. Logistic curve used by Lichess. */
export const winChance = (cp: number) => 100 / (1 + Math.exp(-0.00368208 * cp));

export function loadGame(pgn: string) {
  const g = new Chess();
  g.loadPgn(pgn.trim());
  const moves = g.history({ verbose: true });
  if (!moves.length) throw new Error("No moves found in that PGN.");
  return { moves, headers: g.getHeaders(), fens: [moves[0].before, ...moves.map((m) => m.after)] };
}

export function playLine(fen: string, pv: string[], max = 8): Step[] {
  const g = new Chess(fen), out: Move[] = [];
  for (const u of pv.slice(0, max)) {
    try { out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { break; }
  }
  return out.map((m) => ({ san: m.san, from: m.from, to: m.to, fen: m.after }));
}
export const toSan = (fen: string, pv: string[], max = 6) => playLine(fen, pv, max).map((s) => s.san);

const firstMove = (fen: string, pv: string[]): Move | null => {
  if (!pv[0]) return null;
  try { return new Chess(fen).move({ from: pv[0].slice(0, 2), to: pv[0].slice(2, 4), promotion: pv[0][4] }); } catch { return null; }
};

/** Material the mover keeps once the captures that follow the move stop. */
export function settle(m: Move, pv: string[]): number {
  const g = new Chess(m.after);
  let net = m.captured ? VALUE[m.captured] : 0;
  let sign = -1;
  for (const uci of pv) {
    const next = firstMove(g.fen(), [uci]);
    if (!next?.captured) break;
    net += sign * VALUE[next.captured];
    sign = -sign;
    g.load(next.after);
  }
  return net;
}

export const gain = (m: Move): number => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

interface Loss { points: number; san: string; piece: string }
/** The most the side to move gets back with one capture. `on` is the square of the last capture. */
function regain(fen: string, on: string): number {
  return Math.max(0, ...new Chess(fen).moves({ verbose: true }).filter((x) => x.captured && x.captured !== "k").map((x) => {
    const guarded = x.to !== on && new Chess(x.after).moves({ verbose: true }).some((y) => y.to === x.to && y.captured);
    return gain(x) - (guarded ? VALUE[x.piece] : 0);
  }));
}

/** What the side to move could win on each square, after the best answer. */
function takings(fen: string): Map<string, Loss> {
  const out = new Map<string, Loss>();
  for (const r of new Chess(fen).moves({ verbose: true })) {
    if (!r.captured || r.captured === "k") continue;
    const points = gain(r) - regain(r.after, r.to);
    if (points > (out.get(r.to)?.points ?? 0)) out.set(r.to, { points, san: r.san, piece: NAME[r.captured] });
  }
  return out;
}

/** What the opponent could already win before this move. */
function alreadyLost(m: Move): Map<string, Loss> {
  const f = m.before.split(" ");
  return takings([f[0], f[1] === "w" ? "b" : "w", f[2], "-", f[4], f[5]].join(" "));
}

/** The opponent takes at least two points more than the move won, and that piece was safe before it. */
export function isSacrifice(m: Move, reply: Move | null, net: number): boolean {
  if (offer(m, reply) !== null) return true;
  return net <= -2 && reply !== null && (alreadyLost(m).get(reply.to === m.to ? m.from : reply.to)?.points ?? 0) < 2;
}

/** A piece this move newly leaves for the opponent, worth at least two points, that the best reply does not take. */
export function offer(m: Move, reply: Move | null): Loss | null {
  const before = alreadyLost(m);
  const fresh = [...takings(m.after)].filter(([sq, l]) => l.san !== reply?.san && l.points - gain(m) >= 2 && (before.get(sq === m.to ? m.from : sq)?.points ?? 0) < 2);
  return fresh.map(([, l]) => l).sort((a, b) => b.points - a.points).at(0) ?? null;
}

export const sacrificedPiece = (m: Move, reply: Move | null): string | null =>
  offer(m, reply)?.piece ?? (reply?.captured ? NAME[reply.captured] : null);

export function candidates(fen: string, lines: Line[], played: string | null): Option[] {
  const s = fen.split(" ")[1] === "w" ? 1 : -1;
  const top = lines.at(0) ?? null;
  if (top === null) return [];
  return lines.filter((l) => l?.pv[0]).map((l) => ({
    cp: l.cp, mate: l.mate, played: l.pv[0] === played, steps: playLine(fen, l.pv),
    san: firstMove(fen, l.pv)?.san ?? "", loss: Math.max(0, (winChance(top.cp) - winChance(l.cp)) * s),
  }));
}

export interface Verdict { cp: number; mate: number | null; loss: number; rating: Rating; best: string | null; reply: string | null; sacrificed: string | null }

/** Rates a move the visitor tries out, on the same scale as the game. */
export function judge(fen: string, step: Step, before: Line, after: Line): Verdict {
  const s = fen.split(" ")[1] === "w" ? 1 : -1;
  const best = firstMove(fen, before.pv)?.san ?? null;
  const loss = best === step.san ? 0 : Math.max(0, (winChance(before.cp) - winChance(after.cp)) * s);
  const rating = best === step.san ? "best" : loss < 2 ? "excellent" : loss < 5 ? "good" : loss < 10 ? "inaccuracy" : loss < 20 ? "mistake" : "blunder";
  return { cp: after.cp, mate: after.mate, loss, rating, best, reply: firstMove(step.fen, after.pv)?.san ?? null, sacrificed: null };
}

export function review(moves: Move[], pos: Position[], bookPlies = 0): Reviewed[] {
  const win = pos.map((p) => winChance(p.lines[0].cp));
  const losses: number[] = [], counts = new Map<Rating, number>();
  return moves.map((m, i) => {
    const s = m.color === "w" ? 1 : -1;
    const [top, second] = pos[i].lines;
    const next = pos[i + 1].lines[0];
    const isBest = top.pv[0] === m.lan;
    const loss = isBest ? 0 : Math.max(0, (win[i] - win[i + 1]) * s);
    losses.push(loss);

    const prev = moves[i - 1];
    const recapture = !!prev?.captured && prev.to === m.to;
    const reply = firstMove(m.after, next.pv);
    const net = settle(m, next.pv);
    const mine = (w: number) => (s === 1 ? w : 100 - w);
    const gap = second ? (win[i] - winChance(second.cp)) * s : 0;

    let rating: Rating;
    // A known move counts as book, unless the engine says it really is a mistake.
    if (i < bookPlies && loss < 10) rating = "book";
    else if (loss < 2 && mine(win[i]) < 95 && mine(win[i + 1]) > 45 && isSacrifice(m, reply, net)) rating = "brilliant";
    else if (isBest && gap >= 9 && !recapture) rating = "great";
    else if (isBest) rating = "best";
    else if (loss >= 10 && (losses[i - 1] ?? 0) >= 10 && (win[i - 1] - win[i + 1]) * s < 10) rating = "miss";
    else rating = loss < 2 ? "excellent" : loss < 5 ? "good" : loss < 10 ? "inaccuracy" : loss < 20 ? "mistake" : "blunder";

    const nth = counts.get(rating) ?? moves.length;
    counts.set(rating, nth + 1);
    const bestMove = firstMove(m.before, top.pv);
    const n = Math.floor(i / 2) + 1;
    return {
      ply: i + 1, label: `${n}${m.color === "w" ? "." : "..."} ${m.san}`, san: m.san, from: m.from, to: m.to, color: m.color,
      fen: m.after, cp: next.cp, mate: next.mate, loss, rating,
      best: bestMove?.san ?? "", bestLine: toSan(m.before, top.pv), replyLine: toSan(m.after, next.pv),
      before: m.before, reply: playLine(m.after, next.pv),
      sacrificed: rating === "brilliant" ? sacrificedPiece(m, reply) : null, nth,
      options: candidates(m.before, pos[i].lines, m.lan),
      hung: loss >= 10 && reply?.captured && net <= -1 ? NAME[reply.captured] : null,
      missedCapture: loss >= 10 && bestMove?.captured && !isBest ? NAME[bestMove.captured] : null,
    };
  });
}

/** Score for a finished position, where the engine has nothing to search. */
export function terminal(fen: string): Line | null {
  const g = new Chess(fen);
  if (g.isCheckmate()) { const s = g.turn() === "w" ? -1 : 1; return { cp: s * 10000, mate: 0, pv: [] }; }
  return g.isStalemate() || g.isInsufficientMaterial() ? { cp: 0, mate: null, pv: [] } : null;
}
