import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { candidates, judge, type Step } from "../src/analyse";
import { tryComment } from "../src/coach";
import { branch, previousFen, tryMove, variationFen, walk } from "../src/variation";

const START = new Chess().fen();
const play = (fen: string, san: string): Step => { const m = new Chess(fen).move(san); return { san: m.san, from: m.from, to: m.to, fen: m.after }; };
const e4 = play(START, "e4"), e5 = play(e4.fen, "e5"), c5 = play(e4.fen, "c5"), nf3 = play(e5.fen, "Nf3");

it("starts and extends a variation", () => {
  const v = tryMove(tryMove(null, START, e4), START, e5);
  expect(v.steps.map((s) => s.san)).toEqual(["e4", "e5"]);
  expect(variationFen(v)).toBe(e5.fen);
  expect(previousFen(v)).toBe(e4.fen);
});
it("replaces the rest of the line when another move is tried", () => {
  const v = { ...branch(null, START, [e4, e5, nf3], "engine"), at: 1 };
  expect(tryMove(v, START, c5).steps.map((s) => s.san)).toEqual(["e4", "c5"]);
  expect(tryMove(v, START, e5)).toEqual({ ...v, at: 2 });
});
it("leaves the variation before its first move and stops at its end", () => {
  const v = branch(null, START, [e4], "mine");
  expect(walk(v, -1)).toBeNull();
  expect(walk(v, 1)).toBe(v);
});
it("suggests what should have been played", () => {
  const f3 = play(START, "f3"), before = { cp: 30, mate: null, pv: ["e2e4"] };
  const v = judge(START, f3, before, { cp: -400, mate: null, pv: ["e7e5"] });
  expect(v.rating).toBe("blunder");
  expect(tryComment(v, "YOU HAVE")).toBe("That does not work. The problem is e5. Try e4.");
  expect(judge(START, e4, before, { cp: 30, mate: null, pv: ["e7e5"] }).rating).toBe("best");
});
it("measures loss from the side of the player to move", () => {
  const lines = [{ cp: -50, mate: null, pv: ["e7e5"] }, { cp: 300, mate: null, pv: ["f7f6"] }];
  const o = candidates(e4.fen, lines, "f7f6");
  expect(o.map((x) => x.san)).toEqual(["e5", "f6"]);
  expect(o[0].loss).toBe(0);
  expect(o[1].loss > 20).toBe(true);
  expect(o[1].played).toBe(true);
});
