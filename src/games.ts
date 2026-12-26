/** Finished games by username, newest first, from the public chess.com and Lichess APIs. */
export type Site = "chesscom" | "lichess";
export interface Listed { id: string; pgn: string; side: "w" | "b"; rival: string; rivalRating: number | null; result: "Won" | "Lost" | "Draw"; speed: string; time: number }
export interface GamePage { games: Listed[]; older: (() => Promise<GamePage>) | null }

const PAGE = 20, MONTHS_PER_PAGE = 3;
type Json = Record<string, unknown>;
const isJson = (v: unknown): v is Json => typeof v === "object" && v !== null;
const text = (v: unknown): string | null => (typeof v === "string" ? v : null);
const number = (v: unknown): number | null => (typeof v === "number" ? v : null);
const child = (v: Json, key: string): Json => { const c = v[key]; return isJson(c) ? c : {}; };
const list = (v: unknown, key: string): unknown[] => { const c = isJson(v) ? v[key] : null; return Array.isArray(c) ? c : []; };

async function get(url: string, accept: string): Promise<Response> {
  let r: Response;
  try { r = await fetch(url, { headers: { Accept: accept } }); } catch { throw new Error("Could not reach the site. Check your connection and try again."); }
  if (r.status === 404) throw new Error("No player with that username.");
  if (r.status === 429) throw new Error("The site is limiting requests. Wait a minute, then try again.");
  if (!r.ok) throw new Error(`The site returned an error (${r.status}).`);
  return r;
}

export async function fetchGames(site: Site, name: string): Promise<GamePage> {
  const user = name.trim().toLowerCase();
  if (!/^[\w-]{2,30}$/.test(user)) throw new Error("Enter a valid username.");
  if (site === "lichess") return lichess(user, null);
  const archives = list(await (await get(`https://api.chess.com/pub/player/${user}/games/archives`, "application/json")).json(), "archives");
  return chesscom(user, archives.flatMap((a) => text(a) ?? []).filter((a) => a.startsWith("https://api.chess.com/")).reverse(), []);
}

/** The next page with a game that is not known yet. */
export async function olderThan(site: Site, user: string, known: Set<string>): Promise<GamePage> {
  let page = await fetchGames(site, user);
  while (page.older !== null && page.games.every((g) => known.has(g.id))) page = await page.older();
  return page;
}

function chesscomGame(user: string, g: unknown): Listed | null {
  if (!isJson(g) || g["rules"] !== "chess") return null;
  const white = child(g, "white"), black = child(g, "black"), id = text(g["url"]), pgn = text(g["pgn"]), end = number(g["end_time"]);
  if (id === null || pgn === null || end === null) return null;
  const w = text(white["username"])?.toLowerCase() === user, mine = w ? white : black, other = w ? black : white;
  return { id, pgn, side: w ? "w" : "b", rival: text(other["username"]) ?? "Unknown", rivalRating: number(other["rating"]),
    result: mine["result"] === "win" ? "Won" : other["result"] === "win" ? "Lost" : "Draw", speed: text(g["time_class"]) ?? "", time: end * 1000 };
}

/** Months come one request at a time, newest first. Games that do not fit on the page wait for the next one. */
async function chesscom(user: string, months: string[], held: Listed[]): Promise<GamePage> {
  const ready = [...held], left = [...months];
  for (let i = 0; i < MONTHS_PER_PAGE && ready.length < PAGE; i++) {
    const url = left.shift() ?? null;
    if (url === null) break;
    const games = list(await (await get(url, "application/json")).json(), "games");
    ready.push(...games.reverse().flatMap((g) => chesscomGame(user, g) ?? []));
  }
  const rest = ready.slice(PAGE);
  return { games: ready.slice(0, PAGE), older: rest.length || left.length ? () => chesscom(user, left, rest) : null };
}

function lichessGame(user: string, g: Json): Listed | null {
  const players = child(g, "players"), white = child(players, "white"), black = child(players, "black");
  const id = text(g["id"]), pgn = text(g["pgn"]), time = number(g["lastMoveAt"]);
  if (g["variant"] !== "standard" || id === null || pgn === null || time === null) return null;
  const w = text(child(white, "user")["name"])?.toLowerCase() === user, other = w ? black : white, level = number(other["aiLevel"]);
  return { id, pgn, side: w ? "w" : "b", rival: text(child(other, "user")["name"]) ?? (level === null ? "Anonymous" : `Computer level ${level}`), rivalRating: number(other["rating"]),
    result: text(g["winner"]) === null ? "Draw" : (g["winner"] === "white") === w ? "Won" : "Lost", speed: text(g["speed"]) ?? "", time };
}

async function lichess(user: string, until: number | null): Promise<GamePage> {
  const url = `https://lichess.org/api/games/user/${user}?max=${PAGE}&pgnInJson=true&ongoing=false&finished=true${until === null ? "" : `&until=${until}`}`;
  const lines = (await (await get(url, "application/x-ndjson")).text()).split("\n").filter(Boolean);
  const raw = lines.map((l): unknown => JSON.parse(l)).filter(isJson), oldest = number(raw.at(-1)?.["createdAt"]);
  return { games: raw.flatMap((g) => lichessGame(user, g) ?? []), older: raw.length === PAGE && oldest !== null ? () => lichess(user, oldest - 1) : null };
}
