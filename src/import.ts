/** Finished games by username, from the public chess.com and Lichess APIs. */
export type Site = "chesscom" | "lichess";
export interface Listed { id: string; pgn: string; side: "w" | "b"; rival: string; rating?: number; rivalRating?: number; result: "Won" | "Lost" | "Draw"; speed: string; time: number }

const LIMIT = 20;

async function get(url: string, accept: string) {
  let r: Response;
  try { r = await fetch(url, { headers: { Accept: accept } }); } catch { throw new Error("Could not reach the site. Check your connection and try again."); }
  if (r.status === 404) throw new Error("No player with that username.");
  if (r.status === 429) throw new Error("The site is limiting requests. Wait a minute, then try again.");
  if (!r.ok) throw new Error(`The site returned an error (${r.status}).`);
  return r;
}

export async function fetchGames(site: Site, name: string): Promise<Listed[]> {
  const user = name.trim();
  if (!/^[\w-]{2,30}$/.test(user)) throw new Error("Enter a valid username.");
  return site === "lichess" ? lichess(user) : chesscom(user);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function chesscom(user: string): Promise<Listed[]> {
  const me = user.toLowerCase();
  const { archives = [] } = await (await get(`https://api.chess.com/pub/player/${me}/games/archives`, "application/json")).json();
  const out: Listed[] = [];
  // One request at a time, newest month first, at most three months.
  for (const url of (archives as string[]).slice(-3).reverse()) {
    if (new URL(url).hostname !== "api.chess.com") continue;
    const { games = [] } = await (await get(url, "application/json")).json();
    for (const g of (games as any[]).reverse()) {
      if (g.rules !== "chess" || !g.pgn) continue;
      const w = g.white.username.toLowerCase() === me, mine = w ? g.white : g.black, other = w ? g.black : g.white;
      out.push({ id: g.url, pgn: g.pgn, side: w ? "w" : "b", rival: other.username, rating: mine.rating, rivalRating: other.rating,
        result: mine.result === "win" ? "Won" : other.result === "win" ? "Lost" : "Draw", speed: g.time_class, time: g.end_time * 1000 });
      if (out.length >= LIMIT) return out;
    }
  }
  return out;
}

async function lichess(user: string): Promise<Listed[]> {
  const me = user.toLowerCase();
  const text = await (await get(`https://lichess.org/api/games/user/${me}?max=${LIMIT}&pgnInJson=true&ongoing=false&finished=true`, "application/x-ndjson")).text();
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((g) => g.variant === "standard" && g.pgn).map((g) => {
    const w = g.players.white.user?.name.toLowerCase() === me, mine = w ? g.players.white : g.players.black, other = w ? g.players.black : g.players.white;
    return { id: g.id, pgn: g.pgn, side: w ? "w" : "b", rival: other.user?.name ?? (other.aiLevel ? `Computer level ${other.aiLevel}` : "Anonymous"), rating: mine.rating, rivalRating: other.rating,
      result: !g.winner ? "Draw" : (g.winner === "white") === w ? "Won" : "Lost", speed: g.speed, time: g.lastMoveAt } as Listed;
  });
}
