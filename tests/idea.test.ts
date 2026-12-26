import { Chess } from "chess.js";
import { speakable, tryComment } from "../src/coach";
import { expect, it } from "vitest";
import { playLine, type Option } from "../src/analyse";
import { allBrilliant, brilliantMoves, explain, isBrilliant, outcome, rate, sacrifices } from "../src/idea";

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
it("counts a sacrifice that the opponent should refuse", () => {
  const legal = after("e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5"), o = option(legal, "f3e5 c6e5 d1h5 e5c4 h5b5", 230);
  expect(isBrilliant(legal, o, o)).toBe(true);
  expect(explain(legal, o.steps, true)).toContain("It offers the queen. Bxd1 looks free, but the engine does not take it.");
});
it("does not call a trade or a guarded piece a sacrifice", () => {
  const open = after("e4 c5 Nf3 Nc6 d4 cxd4"), trade = option(open, "f3d4 c6d4 d1d4", 20);
  expect(isBrilliant(open, trade, trade)).toBe(false);
  const queens = after("d4 d5 c4 dxc4 e4 e5"), swap = option(queens, "d4e5 d8d1 e1d1", 20);
  expect(isBrilliant(queens, swap, swap)).toBe(false);
  const lost = after("e4 e5 d4 exd4 Qxd4 Qf6"), late = option(lost, "b1c3 f6d4", 20);
  expect(isBrilliant(lost, late, late)).toBe(false);
});
it("gives one answer when only the engine's top choices show the brilliant move", () => {
  const before = after("d4 e5 e3 e4 Nc3 d5 Bb5+ c6 Be2 Nf6 Bd2 Bb4 a3 Bxc3 Bxc3 O-O Qd2 Be6 O-O-O Nbd7 Nh3 Ng4 Bxg4 Bxg4 Rde1 f5 Nf4 Rf6 h3 h5 hxg4 hxg4 Rh5 g6 Rg5 Nf8 Rh1 Nh7 Nxg6 Kg7");
  const lines = [{ cp: 680, mate: null, pv: ["g5h5", "g7g6", "h5h6", "g6f7", "h6h7"] }, { cp: 550, mate: null, pv: ["c3a5"] }];
  expect(allBrilliant(before, lines, []).map((o) => o.san)).toEqual(["Rgh5"]);
  expect(explain(before, playLine(before, ["g5h5", "g7g6"]), true)).toContain("on purpose");
});
it("does not call a simple trick a sacrifice, even when it is refused", () => {
  for (const pv of ["c3e4 f6e4 d2b4 a7a5 b4d2", "c3e4 b4d2 d1d2"]) { const o = option(PIN, pv, 70); expect(isBrilliant(PIN, o, o)).toBe(false); }
});
it("rates a brilliant move as brilliant when it is tried on the board", () => {
  const legal = after("e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5"), best = { cp: 230, mate: null, pv: ["f3e5", "c6e5", "d1h5"] }, quiet = { cp: 100, mate: null, pv: ["d2d3"] };
  const reply = { cp: 230, mate: null, pv: ["c6e5"] };
  const tried = rate(legal, playLine(legal, ["f3e5"])[0], [best, quiet], [], reply);
  expect(tried?.rating).toBe("brilliant");
  expect(tried === null ? "" : tryComment(tried, "YOU HAVE")).toContain("AND YOU HAVE SACRIFICED THE QUEEEEEN! And it works. Brilliant!");
  expect(rate(legal, playLine(legal, ["d2d3"])[0], [best, quiet], [], { ...reply, cp: 100 })?.rating).toBe("mistake");
});
it("shouts about the rook in the game that asked for it", () => {
  const fen = "r1b1k2r/1pp2pp1/3b1n2/pN5p/8/2N1PB1P/PPP2PP1/2KR3R w kq - 0 16";
  const best = { cp: 660, mate: null, pv: ["d1d6", "c7d6", "b5c7", "e8e7", "c7a8", "c8d7", "a8b6", "d7c6"] };
  const v = rate(fen, playLine(fen, ["d1d6"])[0], [best], [], { cp: 650, mate: null, pv: ["c7d6"] });
  const text = v === null ? "" : tryComment(v, "YOU HAVE");
  expect(text).toBe("AND YOU HAVE SACRIFICED THE ROOOOOK! And it works. Brilliant! The strongest reply is cxd6.");
  expect(speakable(text)).toContain("SACRIFICED THE rook!");
});
