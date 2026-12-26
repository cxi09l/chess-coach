import { afterEach, expect, it, vi } from "vitest";
import { fetchGames } from "../src/import";
import { grade, type Puzzle } from "../src/puzzles";
import { loosePieces } from "../src/threats";
afterEach(() => vi.unstubAllGlobals());

it("rings an attacked, undefended piece", () => {
  expect(loosePieces("4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1")).toEqual(["d5"]);
  expect(loosePieces("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")).toEqual([]);
});
it("spaces clean solves and retires them", () => {
  const p: Puzzle = { fen: "x", side: "w", answers: ["e4"], line: [], played: "a3", game: "", streak: 0, due: 0 };
  let l = [p];
  for (const days of [1, 3, 7]) { l = grade(l, "x", true, 0); expect(l[0].due).toBe(days * 86_400_000); }
  expect(grade(l, "x", true, 0)).toEqual([]);
  expect(grade(l, "x", false, 5)[0]).toMatchObject({ streak: 0, due: 5 });
});
it("rejects bad usernames before any request", async () => {
  const f = vi.fn(); vi.stubGlobal("fetch", f);
  await expect(fetchGames("chesscom", "../admin")).rejects.toThrow("valid username");
  expect(f).not.toHaveBeenCalled();
});
it("explains an unknown player", async () => {
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await expect(fetchGames("lichess", "nobody")).rejects.toThrow("No player");
});
