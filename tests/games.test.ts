import { afterEach, expect, it, vi } from "vitest";
import { fetchGames } from "../src/games";
afterEach(() => vi.unstubAllGlobals());

const BASE = "https://api.chess.com/pub/player/me/games";
const game = (n: number) => ({ rules: "chess", url: `g${n}`, pgn: "1. e4", end_time: n, time_class: "blitz", white: { username: "Me", rating: 860, result: "win" }, black: { username: "Rival", rating: 870, result: "resigned" } });
const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => game(from + i));

it("walks back through a busy month and into older ones", async () => {
  const asked: string[] = [];
  const answers: Record<string, unknown> = { [`${BASE}/archives`]: { archives: [`${BASE}/2026/11`, `${BASE}/2026/12`] }, [`${BASE}/2026/12`]: { games: range(100, 45) }, [`${BASE}/2026/11`]: { games: range(50, 10) } };
  vi.stubGlobal("fetch", async (url: string) => { asked.push(url); return new Response(JSON.stringify(answers[url])); });
  const first = await fetchGames("chesscom", "Me");
  expect(first.games.map((g) => g.id).slice(0, 2)).toEqual(["g144", "g143"]);
  expect(first.games[0]).toMatchObject({ side: "w", rival: "Rival", result: "Won" });
  const second = await first.older?.(), third = await second?.older?.();
  expect([first.games.length, second?.games.length, third?.games.length]).toEqual([20, 20, 15]);
  expect(third?.games.at(-1)?.id).toBe("g50");
  expect(third?.older).toBeNull();
  expect(asked).toHaveLength(3);
});
it("asks Lichess for games before the oldest one shown", async () => {
  const asked: string[] = [];
  const line = (n: number) => JSON.stringify({ id: `l${n}`, variant: "standard", pgn: "1. e4", speed: "blitz", createdAt: n, lastMoveAt: n + 5, winner: "black", players: { white: { user: { name: "Me" } }, black: { user: { name: "Rival" }, rating: 900 } } });
  vi.stubGlobal("fetch", async (url: string) => { asked.push(url); return new Response(Array.from({ length: asked.length === 1 ? 20 : 3 }, (_, i) => line(1000 - i)).join("\n")); });
  const first = await fetchGames("lichess", "me"), second = await first.older?.();
  expect(first.games[0]).toMatchObject({ result: "Lost", rival: "Rival", rivalRating: 900 });
  expect(asked[1]).toContain("&until=980");
  expect(second?.older).toBeNull();
});
