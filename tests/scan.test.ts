import { expect, it } from "vitest";
import type { Line } from "../src/engine";
import { direct, matches, scanGame } from "../src/scan";

const LEGAL = "1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. Nc3 Bg4 5. h3 Bh5 6. Nxe5 Nxe5";
const engine = (best: string) => async (fen: string): Promise<Line[]> => (fen.startsWith("r2qkbnr/ppp2ppp/2np4/4p2b") ? [{ cp: 230, mate: null, pv: ["f3e5", "c6e5", "d1h5"] }] : [{ cp: fen.includes("4N2b") || fen.includes("4n2b") ? 230 : 20, mate: null, pv: [best] }]);

it("counts a brilliant move that was played", async () => {
  expect(await scanGame(LEGAL, "w", engine("a2a3"), () => true, direct)).toMatchObject({ played: 1, missed: 0 });
  expect(await scanGame(LEGAL, "b", engine("a2a3"), () => true, direct)).toMatchObject({ played: 0 });
});
it("counts a brilliant move that was missed", async () => {
  expect(await scanGame(LEGAL.replace("6. Nxe5 Nxe5", "6. d3 Nf6"), "w", engine("a2a3"), () => true, direct)).toMatchObject({ played: 0, missed: 1 });
});
it("finds a missed brilliant move that is not among the engine's top choices", async () => {
  const quiet = [{ cp: 235, mate: null, pv: ["d2d3"] }], sacrifice = [{ cp: 230, mate: null, pv: ["f3e5", "c6e5", "d1h5"] }];
  const search = async (fen: string, only: string[]): Promise<Line[]> => (only.length ? (only.includes("f3e5") && fen.startsWith("r2qkbnr/ppp2ppp/2np4/4p2b") ? sacrifice : [{ cp: -900, mate: null, pv: [only[0]] }]) : quiet);
  expect(await scanGame(LEGAL.replace("6. Nxe5 Nxe5", "6. d3 Nf6"), "w", search, () => true, direct)).toMatchObject({ played: 0, missed: 1 });
});
it("stops when it is no longer wanted", async () => expect(await scanGame(LEGAL, "w", engine("a2a3"), () => false, direct)).toBeNull());
it("filters games", () => {
  const s = { played: 1, missed: 0, blunders: 2 };
  expect((["all", "played", "missed", "blunders", "clean"] as const).map((f) => matches(s, f))).toEqual([true, true, false, true, false]);
  expect(matches(null, "all")).toBe(true);
  expect(matches(null, "clean")).toBe(false);
});
