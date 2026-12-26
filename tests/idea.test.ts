import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { playLine, type Option } from "../src/analyse";
import { brilliantMoves, explain, isBrilliant, outcome, sacrifices } from "../src/idea";

const after = (moves: string): string => { const g = new Chess(); moves.split(" ").forEach((m) => g.move(m)); return g.fen(); };
const option = (fen: string, pv: string, cp: number): Option => { const steps = playLine(fen, pv.split(" ")); return { san: steps[0].san, cp, mate: null, loss: 0, played: false, steps }; };

const PIN = after("d4 e5 e3 e4 Nc3 d5 Bb5+ c6 Be2 Nf6 Bd2 Bb4");
const GREEK = after("e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 Nf3 Be7 Bd3 O-O");

it("explains a move that wins a pawn and where it leads", () => {
  const o = option(PIN, "c3e4 f6e4 d2b4 a7a5 b4d2", 70);
  expect(explain(PIN, o.steps, true)).toContain("It wins a pawn.");
  expect(explain(PIN, o.steps, true)).toContain("If Nxe4, then Bxb4.");
  expect(outcome(PIN, o.steps, 70, null)).toBe("After Bd2, White has won a pawn. The position is slightly better for White (+0.7).");
  expect(isBrilliant(PIN, o, o)).toBe(false);
});
it("finds a sound sacrifice and explains it", () => {
  const o = option(GREEK, "d3h7 g8h7 f3g5 h7g8 d1h5", 200);
  expect(isBrilliant(GREEK, o, o)).toBe(true);
  expect(explain(GREEK, o.steps, true)).toContain("It gives up the bishop on purpose.");
  expect(isBrilliant(GREEK, { ...o, loss: 8 }, o)).toBe(false);
  expect(isBrilliant(GREEK, { ...o, cp: -400 }, o)).toBe(false);
});
it("sees a fork and a mate", () => {
  const fork = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
  expect(explain(fork, playLine(fork, ["d5c7", "e8d7", "c7a8"]), true)).toContain("It gives check and also attacks the rook.");
  const mate = after("f3 e5 g4");
  expect(explain(mate, playLine(mate, ["d8h4"]), true)).toBe("It is checkmate.");
  expect(outcome(mate, playLine(mate, ["d8h4"]), -10000, 0)).toBe("It ends in checkmate after 1 move.");
});
it("finds a brilliant move outside the engine's first choices", () => {
  expect(sacrifices(GREEK).includes("d3h7")).toBe(true);
  expect(sacrifices(new Chess().fen())).toEqual([]);
  const best = { cp: 210, mate: null, pv: ["h2h4"] }, sound = { cp: 200, mate: null, pv: ["d3h7", "g8h7", "f3g5", "h7g8", "d1h5"] };
  expect(brilliantMoves(GREEK, best, [sound]).map((o) => o.san)).toEqual(["Bxh7+"]);
  expect(brilliantMoves(GREEK, best, [{ ...sound, cp: 60 }])).toEqual([]);
});
