import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { loadGame, review } from "../src/analyse";
import { findOpening, type Book } from "../src/book";
import { SAMPLE } from "../src/sample";
let book: Book;
beforeAll(() => { execSync("node scripts/build-openings.mjs"); book = JSON.parse(readFileSync("public/openings.json", "utf8")); });
const open = (pgn: string) => findOpening(loadGame(pgn).fens, book);

it("names common openings", () => {
  expect(open("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6").name).toContain("Ruy Lopez");
  expect(open("1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6").name).toContain("Najdorf");
  expect(open(SAMPLE).name).toContain("Englund");
});
it("finds the same opening through another move order", () =>
  expect(open("1. Nf3 d5 2. d4").name).toBe(open("1. d4 d5 2. Nf3").name));
it("still calls a known move a mistake when it loses a lot", () => {
  const g = loadGame("1. e4 e5"), mk = (cp: number) => [{ cp, mate: null, pv: ["a2a3"] }];
  const r = review(g.moves, [mk(0), mk(10), mk(400)].map((lines, i) => ({ fen: g.fens[i], lines })), 2);
  expect(r.map((m) => m.rating)).toEqual(["excellent", "blunder"].map((x, i) => (i ? x : "book")));
});
