import { readFileSync } from "node:fs";
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
import { beforeEach, expect, it } from "vitest";
import { adminChange, adminList, handle, listIdeas, network, postIdea, uuidv7, voteIdea, type Context, type Database, type Idea, type Statement } from "../server/ideas";

const SITE = "https://chess.test", KEY = "k".repeat(40), FIRST = "0193f000-0000-7000-8000-000000000001", DONE = "0193f000-0000-7000-8000-000000000008";
const { DatabaseSync: Sqlite } = process.getBuiltinModule("node:sqlite");

function d1(db: DatabaseSync): Database {
  const prepare = (sql: string): Statement => {
    let values: SQLInputValue[] = [];
    const s: Statement = {
      bind: (...v) => { values = v; return s; },
      all: async <T>() => ({ results: db.prepare(sql).all(...values) as T[] }),
      first: async <T>() => (db.prepare(sql).get(...values) as T | undefined) ?? null,
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
    };
    return s;
  };
  return { prepare, batch: (all) => Promise.all(all.map((s) => s.run())) };
}

let DB: Database;
beforeEach(() => { const db = new Sqlite(":memory:"); db.exec(readFileSync("migrations/0001_ideas.sql", "utf8")); DB = d1(db); });

function context(body: Record<string, unknown> | null, headers: Record<string, string> = {}, id: string = ""): Context {
  const request = new Request(`${SITE}/api/ideas`, { method: body === null ? "GET" : "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": "1.1.1.1", ...headers }, ...(body !== null && { body: JSON.stringify(body) }) });
  return { request, env: { DB, HASH_SALT: "salt", ADMIN_KEY: KEY, TURNSTILE_SECRET: "t" }, params: { id } };
}
const ideas = async (headers: Record<string, string> = {}): Promise<Idea[]> => (await (await listIdeas(context(null, headers))).json()).ideas;
const human = async () => true, robot = async () => false;
const GOOD = { title: "Show the clock times", text: "See where I ran out of time.", role: "player", token: "x" };
const admin = { Authorization: `Bearer ${KEY}` };

it("holds a new idea until it is approved", async () => {
  expect((await handle(() => postIdea(context(GOOD), human))).status).toBe(201);
  expect(await ideas()).toHaveLength(8);
  const all: Idea[] = (await (await adminList(context(null, admin))).json()).ideas;
  expect(all[0].title).toBe("Show the clock times");
  await adminChange(context({ id: all[0].id, action: "approve" }, admin));
  expect(await ideas()).toHaveLength(9);
});
it("refuses bad ideas, bots, other sites and too many posts", async () => {
  const status = async (c: Context, check = human) => (await handle(() => postIdea(c, check))).status;
  expect(await status(context({ ...GOOD, title: "Hi" }))).toBe(400);
  expect(await status(context({ ...GOOD, role: "team" }))).toBe(400);
  expect(await status(context({ ...GOOD, text: "x".repeat(601) }))).toBe(400);
  expect(await status(context(GOOD), robot)).toBe(400);
  expect(await status(context(GOOD, { Origin: "https://evil.test" }))).toBe(403);
  for (let i = 0; i < 3; i++) expect(await status(context(GOOD))).toBe(201);
  expect(await status(context(GOOD))).toBe(429);
  expect(await status(context(GOOD, { "CF-Connecting-IP": "2.2.2.2" }))).toBe(201);
});
it("counts one vote per browser and lets it be taken back", async () => {
  const r = await voteIdea(context({ on: true }, {}, FIRST)), cookie = (r.headers.get("Set-Cookie") ?? "").split(";")[0];
  expect(await r.json()).toEqual({ votes: 1, mine: true });
  expect(await (await voteIdea(context({ on: true }, { Cookie: cookie }, FIRST))).json()).toEqual({ votes: 1, mine: true });
  expect((await ideas({ Cookie: cookie }))[0]).toMatchObject({ id: FIRST, votes: 1, mine: true });
  expect((await ideas())[0]).toMatchObject({ id: FIRST, votes: 1, mine: false });
  expect(await (await voteIdea(context({ on: false }, { Cookie: cookie }, FIRST))).json()).toEqual({ votes: 0, mine: false });
});
it("limits votes from one address and refuses finished or unknown ideas", async () => {
  for (let i = 0; i < 8; i++) await voteIdea(context({ on: true }, {}, FIRST));
  expect((await ideas())[0].votes).toBe(5);
  expect((await handle(() => voteIdea(context({ on: true }, {}, DONE)))).status).toBe(409);
  expect((await handle(() => voteIdea(context({ on: true }, {}, "nope")))).status).toBe(404);
});
it("keeps the admin actions behind the key", async () => {
  expect((await handle(() => adminList(context(null)))).status).toBe(401);
  expect((await handle(() => adminChange(context({ id: FIRST, action: "delete" }, { Authorization: "Bearer wrong" })))).status).toBe(401);
  await adminChange(context({ id: FIRST, action: "building" }, admin));
  expect((await ideas()).find((i) => i.id === FIRST)?.status).toBe("building");
  await adminChange(context({ id: FIRST, action: "delete" }, admin));
  expect(await ideas()).toHaveLength(7);
});
it("makes ids that sort by time", () => {
  expect(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuidv7(Date.now()))).toBe(true);
  expect(uuidv7(1000) < uuidv7(2000)).toBe(true);
});
it("treats one IPv6 network as one address", async () => {
  expect(network("2001:DB8:0:1::5")).toBe(network("2001:db8:0:1:ffff:1:2:3"));
  expect(network("2001:db8:0:1::5") === network("2001:db8:0:2::5")).toBe(false);
  expect(network("::ffff:1.2.3.4")).toBe("1.2.3.4");
  for (let i = 0; i < 8; i++) await voteIdea(context({ on: true }, { "CF-Connecting-IP": `2001:db8:0:1::${i}` }, FIRST));
  expect((await ideas())[0].votes).toBe(5);
});
