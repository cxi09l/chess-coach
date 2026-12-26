import { afterEach, expect, it, vi } from "vitest";
import { olderThan } from "../src/games";
import { lastUser, loadPlayer, loadResult, rememberUser, resultKey } from "../src/store";
afterEach(() => vi.unstubAllGlobals());

it("keeps different searches of one position apart", () => {
  const keys = [resultKey("f", 400_000, []), resultKey("f", 60_000, []), resultKey("f", 400_000, ["a2a3", "b2b3"]), resultKey("g", 400_000, [])];
  expect(new Set(keys).size).toBe(4);
  expect(resultKey("f", 1, ["b", "a"])).toBe(resultKey("f", 1, ["a", "b"]));
});
it("works when the browser has no storage", async () => {
  expect(await loadResult("x")).toBeNull();
  expect(await loadPlayer()).toBeNull();
});
it("remembers the last username", () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) });
  expect(lastUser()).toEqual({ site: "chesscom", user: "" });
  rememberUser({ site: "lichess", user: "smsinx" });
  expect(lastUser()).toEqual({ site: "lichess", user: "smsinx" });
  saved.set("last-user", "{broken");
  expect(lastUser().user).toBe("");
});
it("skips pages that are already saved", async () => {
  const game = (n: number) => ({ rules: "chess", url: `g${n}`, pgn: "1. e4", end_time: n, time_class: "blitz", white: { username: "me" }, black: { username: "x" } });
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(url.endsWith("archives") ? { archives: ["https://api.chess.com/m"] } : { games: Array.from({ length: 50 }, (_, i) => game(i)) })));
  const known = new Set(Array.from({ length: 25 }, (_, i) => `g${49 - i}`));
  const page = await olderThan("chesscom", "me", known);
  expect(page.games[0].id).toBe("g29");
});
