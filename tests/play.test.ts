import { Chess } from "chess.js";
import { expect, it } from "vitest";
import type { Step } from "../src/analyse";
import { loadGame } from "../src/analyse";
import { LEVELS, pickMove } from "../src/bot";
import { gamePgn } from "../src/Play";

const START = new Chess().fen();
const lines = ["e2e4", "d2d4", "g1f3"].map((m) => ({ cp: 20, mate: null, pv: [m] }));
const steps = (moves: string[]): Step[] => { const g = new Chess(); return moves.map((x) => { const m = g.move(x); return { san: m.san, from: m.from, to: m.to, fen: m.after }; }); };

it("plays the best move at full strength", () => {
  for (const r of [0, 0.5, 0.999]) expect(pickMove(START, lines, LEVELS[4], () => r)).toBe("e2e4");
});
it("sometimes slips at the easy levels, but always legally", () => {
  const legal = new Chess().moves({ verbose: true }).map((m) => String(m.lan));
  for (const r of [0, 0.2, 0.34, 0.5, 0.999]) expect(legal.includes(pickMove(START, lines, LEVELS[0], () => r) ?? "")).toBe(true);
  expect(pickMove(START, [], LEVELS[4], () => 0.5) === null).toBe(false);
});
it("has no move when the game is over", () => {
  expect(pickMove(steps(["f3", "e5", "g4", "Qh4#"])[3].fen, [], LEVELS[0], () => 0)).toBeNull();
});
it("hands a finished game to the review", () => {
  const mate = loadGame(gamePgn(steps(["f3", "e5", "g4", "Qh4#"]), "w", "Casual", false));
  expect(mate.moves).toHaveLength(4);
  expect(mate.headers["Result"]).toBe("0-1");
  expect(mate.headers["Black"]).toBe("Stockfish (Casual)");
  expect(loadGame(gamePgn(steps(["e4", "e5"]), "b", "Club", true)).headers["Result"]).toBe("1-0");
});
