import { expect, it } from "vitest";
import { loadGame, playLine, review, winChance } from "../src/analyse";
import { speakable } from "../src/coach";
import { SAMPLE } from "../src/sample";

it("reads a PGN", () => expect(loadGame(SAMPLE).moves).toHaveLength(43));
it("rejects an empty game", () => expect(() => loadGame("")).toThrow());
it("win chance is even at zero", () => expect(winChance(0)).toBe(50));
it("reads notation aloud", () => {
  expect(speakable("Nxg6 was better.")).toBe("knight takes g6 was better.");
  expect(speakable("O-O-O")).toBe("castles queenside");
});
it("flags a hanging queen as a blunder", () => {
  const g = loadGame("1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5");
  const lines = [20, 20, 20, 0, 0, -900, -900], best = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "c6e5", "d2d4"];
  const r = review(g.moves, g.fens.map((fen, i) => ({ fen, lines: [{ cp: lines[i], mate: null, pv: [best[i]] }] })));
  expect(r[4].rating).toBe("blunder");
  expect(r[4].hung).toBe("queen");
});
it("plays a variation out as board positions", () => {
  const s = playLine("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", ["e2e4", "e7e5", "bad"]);
  expect(s.map((x) => x.san)).toEqual(["e4", "e5"]);
  expect(s[1].fen).toContain("4p3/4P3");
});
