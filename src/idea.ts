import { Chess, type Move } from "chess.js";
import { candidates, gain, isSacrifice, judge, NAME, offer, sacrificedPiece, VALUE, winChance, type Option, type Step, type Verdict } from "./analyse";
import { showEval } from "./coach";
import type { Line } from "./engine";
import { loosePieces } from "./threats";

const sideName = (c: "w" | "b"): string => (c === "w" ? "White" : "Black");
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;
const amount = (n: number): string => (n === 1 ? "a pawn" : `${n} points of material`);

function replay(fen: string, steps: Step[]): Move[] {
  const g = new Chess(fen);
  return steps.map((s) => g.move(s.san));
}

/** Material for the first mover once the opening captures stop. */
function exchange(moves: Move[]): number {
  const quiet = moves.findIndex((m, i) => i > 0 && !m.captured);
  return balance(quiet === -1 ? moves : moves.slice(0, quiet));
}
const balance = (moves: Move[]): number => moves.reduce((sum, m, i) => sum + (i % 2 ? -gain(m) : gain(m)), 0);

/** The same sacrifice rule that rates a played move as brilliant. */
export function isBrilliant(fen: string, o: Option, best: Option): boolean {
  if (o.loss >= 2 || !o.steps.length) return false;
  const white = fen.split(" ")[1] === "w", mine = (cp: number) => (white ? winChance(cp) : 100 - winChance(cp));
  if (mine(best.cp) >= 95 || mine(o.cp) <= 45) return false;
  const moves = replay(fen, o.steps);
  return isSacrifice(moves[0], moves.at(1) ?? null, exchange(moves));
}

/** Legal moves (UCI) that leave a piece attacked and worth at least two points more than the move won. The engine decides which are sound. */
export function sacrifices(fen: string): string[] {
  const g = new Chess(fen), me = g.turn(), foe = me === "w" ? "b" : "w";
  return g.moves({ verbose: true }).filter((m) => {
    g.move({ from: m.from, to: m.to, promotion: m.promotion });
    const offered = g.board().flat().some((p) => p !== null && p.color === me && VALUE[p.type] - gain(m) >= 2 && g.isAttacked(p.square, foe));
    g.undo();
    return offered;
  }).map((m) => m.lan);
}

/** Sacrifices from a search of only those moves, kept when they are nearly as good as the best move. */
export function brilliantMoves(fen: string, best: Line, tested: Line[]): Option[] {
  const [top, ...rest] = candidates(fen, [best, ...tested], null);
  return rest.filter((o) => isBrilliant(fen, o, top));
}

/** The one answer for a position: brilliant moves among the engine's top choices, then those from the sacrifice search. */
export function allBrilliant(fen: string, lines: Line[], found: Option[]): Option[] {
  const known = answers.get(lines) ?? null;
  if (known !== null && known.fen === fen && known.found === found) return known.all;
  const all = findBrilliant(fen, lines, found);
  answers.set(lines, { fen, found, all });
  return all;
}
const answers = new WeakMap<Line[], { fen: string; found: Option[]; all: Option[] }>();

function findBrilliant(fen: string, lines: Line[], found: Option[]): Option[] {
  const top = candidates(fen, lines, null), best = top.at(0) ?? null;
  const first = best === null ? [] : top.filter((o) => isBrilliant(fen, o, best));
  return [...first, ...found.filter((o) => !first.some((x) => x.san === o.san))];
}

/** Rates a tried move with the same brilliant check as the suggestions, so the two always agree. */
export function rate(fen: string, step: Step, lines: Line[], found: Option[], after: Line): Verdict | null {
  const before = lines.at(0) ?? null;
  if (before === null) return null;
  const verdict = judge(fen, step, before, after), brilliant = allBrilliant(fen, lines, found).find((o) => o.san === step.san) ?? null;
  if (brilliant === null) return verdict;
  const [move, reply = null] = replay(fen, brilliant.steps);
  return { ...verdict, rating: "brilliant", loss: brilliant.loss, sacrificed: sacrificedPiece(move, reply) };
}

/** Enemy pieces the moved piece could take next with profit. */
function targets(m: Move): string[] {
  const f = m.after.split(" ");
  const g = new Chess([f[0], m.color, f[2], "-", f[4], f[5]].join(" "));
  const hits = g.moves({ square: m.to, verbose: true }).filter((x) => x.captured && x.captured !== "k" && x.captured !== "p");
  const piece = m.promotion ?? m.piece;
  const worth = hits.filter((x) => VALUE[x.captured ?? "p"] > VALUE[piece] || !new Chess(m.after).attackers(x.to, m.color === "w" ? "b" : "w").length);
  return [...new Set(worth.map((x) => NAME[x.captured ?? "p"]))];
}

/** Why the first move of a line makes sense, from facts on the board and the line itself. */
export function explain(fen: string, steps: Step[], sound: boolean): string {
  const moves = replay(fen, steps), first = moves.at(0) ?? null;
  if (first === null) return "";
  if (first.san.endsWith("#")) return "It is checkmate.";
  const reply = moves.at(1) ?? null, follow = moves.at(2) ?? null;
  const net = exchange(moves), check = first.san.endsWith("+"), hits = targets(first);
  const looseBefore = loosePieces(fen), looseAfter = loosePieces(first.after);
  const saved = looseBefore.filter((q) => q !== first.from && new Chess(fen).get(q)?.color === first.color && new Chess(first.after).get(q)?.color === first.color && !looseAfter.includes(q));
  const why: string[] = [], offered = sound ? offer(first, reply) : null;

  if (offered !== null) why.push(`It offers the ${offered.piece}. ${offered.san} looks free, but the engine does not take it.`);
  else if (net <= -2 && reply?.captured) why.push(sound ? `It gives up the ${NAME[reply.captured]} on purpose.` : `It loses the ${NAME[reply.captured]} to ${reply.san}.`);
  else if (net > 0) why.push(first.promotion ? "It promotes the pawn." : `It wins ${amount(net)}.`);
  else if (first.captured && reply?.captured) why.push(`It trades the ${NAME[first.piece]} for the ${NAME[first.captured]}.`);
  if (check) why.push(hits.length ? `It gives check and also attacks the ${hits[0]}.` : "It gives check, so the king must be dealt with first.");
  else if (hits.length > 1) why.push(`It attacks the ${hits[0]} and the ${hits[1]} at the same time.`);
  else if (hits.length === 1) why.push(`It attacks the ${hits[0]}.`);
  if (first.san.startsWith("O-O")) why.push("It brings the king to safety and the rook into play.");
  if (looseBefore.includes(first.from) && !looseAfter.includes(first.to) && !first.captured) why.push(`It moves the ${NAME[first.piece]} out of danger.`);
  const kept = saved.at(0) ?? null, keptType = kept === null ? null : new Chess(first.after).get(kept)?.type ?? null;
  if (keptType !== null && !check) why.push(`It takes care of the ${NAME[keptType]} on ${kept}.`);
  if (!why.length && "nb".includes(first.piece) && first.from[1] === (first.color === "w" ? "1" : "8")) why.push(`It develops the ${NAME[first.piece]}.`);
  if (!why.length && first.piece === "p" && "de".includes(first.to[0]) && "45".includes(first.to[1])) why.push("It takes space in the centre.");

  const text = why.slice(0, 2);
  if (reply !== null && follow !== null) text.push(`If ${reply.san}, then ${follow.san}.`);
  return text.join(" ");
}

function standing(cp: number): string {
  if (Math.abs(cp) < 40) return "about equal";
  const who = cp > 0 ? "White" : "Black";
  return Math.abs(cp) < 100 ? `slightly better for ${who}` : Math.abs(cp) < 300 ? `better for ${who}` : `winning for ${who}`;
}

/** Where a line ends up. Trailing captures are left out, because the next recapture is unknown. */
export function outcome(fen: string, steps: Step[], cp: number, mate: number | null): string {
  const moves = replay(fen, steps), last = moves.at(-1) ?? null;
  if (last === null) return "";
  if (last.san.endsWith("#")) return `It ends in checkmate after ${plural(Math.ceil(moves.length / 2), "move")}.`;
  if (mate !== null) return `${mate > 0 ? "White" : "Black"} can force mate in ${Math.abs(mate)}.`;
  const quiet = moves.findLastIndex((m) => !m.captured);
  const line = quiet === -1 ? moves : moves.slice(0, quiet + 1), net = balance(line);
  const who = moves[0].color, other = who === "w" ? "b" : "w";
  const material = net === 0 ? "material is level with where it started" : `${sideName(net > 0 ? who : other)} has won ${amount(Math.abs(net))}`;
  return `After ${line.at(-1)?.san ?? last.san}, ${material}. The position is ${standing(cp)} (${showEval(cp, null)}).`;
}
