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
const lastMove = (pgn: string, best: string, reply: string[], before = 20, after = 20) => {
  const g = loadGame(pgn), n = g.moves.length;
  const pos = g.fens.map((fen, i) => ({ fen, lines: [{ cp: i === n ? after : before, mate: null, pv: i === n ? reply : [i === n - 1 ? best : "a1a1"] }] }));
  return review(g.moves, pos)[n - 1];
};
it("does not call an equal trade brilliant", () => {
  expect(lastMove("1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4", "f3d4", ["c6d4", "d1d4"]).rating).toBe("best");
  expect(lastMove("1. e4 e5 2. d4 exd4 3. Qxd4 Qf6 4. Nc3 Nc6 5. Qe3 Qe6 6. Qd4 Qe5", "e6e5", ["d4e5", "c6e5"]).rating).toBe("best");
});
it("calls a sound sacrifice brilliant", () =>
  expect(lastMove("1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. e5 Nfd7 5. Nf3 Be7 6. Bd3 O-O 7. Bxh7+", "d3h7", ["g8h7", "f3g5"]).rating).toBe("brilliant"));
it("does not call a defended piece hanging", () => {
  const trade = lastMove("1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4", "f1b5", ["c6d4", "d1d4"], 300, -300);
  expect(trade.rating).toBe("blunder");
  expect(trade.hung).toBeNull();
});
it("plays a variation out as board positions", () => {
  const s = playLine("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", ["e2e4", "e7e5", "bad"]);
  expect(s.map((x) => x.san)).toEqual(["e4", "e5"]);
  expect(s[1].fen).toContain("4p3/4P3");
});
