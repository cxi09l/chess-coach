import type { Line } from "./engine";
import type { Listed, Site } from "./games";

/** Engine results and imported games, kept in this browser. Change ENGINE when the engine or its settings change. */
const ENGINE = "sf19-lite-mpv3", NAME = "chess-coach", VERSION = 1;
const MAX_RESULTS = 30_000, PRUNE = 5_000, PV_KEPT = 16;
export interface SavedPlayer { site: Site; user: string; games: Listed[] }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isLine = (v: unknown): v is Line => isRecord(v) && typeof v["cp"] === "number" && (v["mate"] === null || typeof v["mate"] === "number") && Array.isArray(v["pv"]) && v["pv"].every((m) => typeof m === "string");
const isListed = (v: unknown): v is Listed => isRecord(v) && typeof v["id"] === "string" && typeof v["pgn"] === "string" && (v["side"] === "w" || v["side"] === "b") && typeof v["rival"] === "string"
  && (v["rivalRating"] === null || typeof v["rivalRating"] === "number") && (v["result"] === "Won" || v["result"] === "Lost" || v["result"] === "Draw") && typeof v["speed"] === "string" && typeof v["time"] === "number";

export const resultKey = (fen: string, nodes: number, only: string[]): string => `${ENGINE}|${nodes}|${[...only].sort().join(",")}|${fen}`;

let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    if (!("indexedDB" in globalThis)) return resolve(null);
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => { r.result.createObjectStore("results", { keyPath: "key" }).createIndex("savedAt", "savedAt"); r.result.createObjectStore("players"); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => { console.warn("Results will not be saved in this browser.", r.error); resolve(null); };
  });
  return opening;
}
const done = <T,>(r: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

/** The app works without storage, so a storage fault is reported and then treated as "not saved". */
async function attempt<T>(work: (db: IDBDatabase) => Promise<T>): Promise<T | null> {
  try { const db = await open(); return db === null ? null : await work(db); } catch (e) { console.warn("Browser storage failed.", e); return null; }
}

export async function loadResult(key: string): Promise<Line[] | null> {
  const row: unknown = await attempt((db) => done(db.transaction("results").objectStore("results").get(key)));
  const lines = isRecord(row) ? row["lines"] : null;
  return Array.isArray(lines) && lines.length > 0 && lines.every(isLine) ? lines : null;
}

export async function saveResult(key: string, lines: Line[]): Promise<null> {
  const short = lines.map((l) => ({ ...l, pv: l.mate === null ? l.pv.slice(0, PV_KEPT) : l.pv }));
  await attempt((db) => done(db.transaction("results", "readwrite").objectStore("results").put({ key, lines: short, savedAt: Date.now() })));
  return null;
}

/** Drops the oldest results when there are too many. */
export async function pruneResults(max: number = MAX_RESULTS): Promise<null> {
  await attempt(async (db) => {
    const store = db.transaction("results", "readwrite").objectStore("results");
    let extra = (await done(store.count())) - max;
    if (extra <= 0) return null;
    extra += Math.min(PRUNE, max);
    await new Promise<null>((resolve, reject) => {
      const r = store.index("savedAt").openCursor();
      r.onerror = () => reject(r.error);
      r.onsuccess = () => { const c = r.result; if (c === null || extra-- <= 0) return resolve(null); c.delete(); c.continue(); };
    });
    return null;
  });
  return null;
}

export async function loadPlayer(): Promise<SavedPlayer | null> {
  const row: unknown = await attempt((db) => done(db.transaction("players").objectStore("players").get("last")));
  if (!isRecord(row) || !(row["site"] === "chesscom" || row["site"] === "lichess") || typeof row["user"] !== "string" || !Array.isArray(row["games"])) return null;
  return { site: row["site"], user: row["user"], games: row["games"].filter(isListed) };
}
export async function savePlayer(p: SavedPlayer): Promise<null> {
  await attempt((db) => done(db.transaction("players", "readwrite").objectStore("players").put(p, "last")));
  return null;
}

export interface LastUser { site: Site; user: string }
/** Kept apart from the games so the name is there on the first paint. */
export function lastUser(): LastUser {
  const none: LastUser = { site: "chesscom", user: "" };
  try {
    const v: unknown = JSON.parse(localStorage.getItem("last-user") ?? "null");
    return isRecord(v) && typeof v["user"] === "string" && (v["site"] === "chesscom" || v["site"] === "lichess") ? { site: v["site"], user: v["user"] } : none;
  } catch { return none; }
}
export function rememberUser(last: LastUser) {
  try { localStorage.setItem("last-user", JSON.stringify(last)); } catch { /* private mode */ }
}
