export interface Statement { bind(...values: (string | number)[]): Statement; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null>; run(): Promise<{ meta: { changes: number } }> }
export interface Database { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]> }
export interface Env { DB: Database; HASH_SALT: string; ADMIN_KEY: string; TURNSTILE_SECRET: string }
export interface Context { request: Request; env: Env; params: Record<string, string | string[]> }
export type Status = "open" | "next" | "building" | "done";
export interface Idea { id: string; title: string; text: string; role: string; status: Status; votes: number; mine: boolean; createdAt: number }
export type BotCheck = (token: string, address: string, secret: string) => Promise<boolean>;

interface Row { id: string; title: string; text: string; role: string; status: Status; votes: number; mine: number | null; created_at: number; approved: number }
const STATUSES: Status[] = ["open", "next", "building", "done"];
const DAY = 86_400_000, POSTS_PER_DAY = 3, VOTES_PER_ADDRESS = 5, MAX_BODY = 8_000;
const VOTER = /(?:^|; )voter=([0-9a-f-]{36})(?:;|$)/;

export class Refused extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function uuidv7(now: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16)), time = now.toString(16).padStart(12, "0");
  bytes[6] = (bytes[6] & 0x0f) | 0x70; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = time + [...bytes.slice(6)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** One network counts as one address: a home IPv6 connection owns a whole /64. */
export function network(address: string): string {
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(address)?.at(1) ?? null;
  if (v4 !== null) return v4;
  if (!address.includes(":")) return address;
  const [head, tail = ""] = address.toLowerCase().split("::"), left = head.split(":").filter(Boolean), right = tail.split(":").filter(Boolean);
  const groups = address.includes("::") ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
const addressOf = (r: Request): string => r.headers.get("CF-Connecting-IP") ?? "unknown";
const addressHash = (r: Request, env: Env): Promise<string> => sha256(env.HASH_SALT + network(addressOf(r)));
const voterOf = (r: Request): string | null => VOTER.exec(r.headers.get("Cookie") ?? "")?.at(1) ?? null;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const line = (v: unknown): string => (typeof v === "string" ? v.replace(/\p{C}+/gu, " ").replace(/\s+/g, " ").trim() : "");

async function readBody(r: Request): Promise<Record<string, unknown>> {
  const origin = r.headers.get("Origin");
  if (origin !== null && origin !== new URL(r.url).origin) throw new Refused(403, "This request came from another site.");
  if (!(r.headers.get("Content-Type") ?? "").startsWith("application/json")) throw new Refused(415, "Send JSON.");
  const text = await r.text();
  if (text.length > MAX_BODY) throw new Refused(413, "That is too long.");
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new Refused(400, "The request is not valid JSON."); }
  if (!isRecord(body)) throw new Refused(400, "The request is not valid.");
  return body;
}

export function json(body: unknown, status: number = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
}

/** Known refusals keep their message. Anything else is logged and hidden behind a reference. */
export async function handle(work: () => Promise<Response>): Promise<Response> {
  const reference = uuidv7(Date.now());
  try {
    const r = await work();
    r.headers.set("X-Request-Id", reference);
    return r;
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message, reference }, e.status, { "X-Request-Id": reference });
    console.error(reference, e);
    return json({ error: "Something went wrong. Try again.", reference }, 500, { "X-Request-Id": reference });
  }
}

const toIdea = (r: Row): Idea => ({ id: r.id, title: r.title, text: r.text, role: r.role, status: r.status, votes: r.votes, mine: r.mine === 1, createdAt: r.created_at });
const SELECT = "SELECT i.id, i.title, i.text, i.role, i.status, i.approved, i.created_at, COUNT(v.voter) AS votes, MAX(v.voter = ?) AS mine FROM ideas i LEFT JOIN votes v ON v.idea_id = i.id";

export async function listIdeas({ request, env }: Context): Promise<Response> {
  const { results } = await env.DB.prepare(`${SELECT} WHERE i.approved = 1 GROUP BY i.id ORDER BY votes DESC, i.created_at DESC LIMIT 200`).bind(voterOf(request) ?? "").all<Row>();
  return json({ ideas: results.map(toIdea) });
}

export async function postIdea({ request, env }: Context, botCheck: BotCheck): Promise<Response> {
  const body = await readBody(request), title = line(body["title"]), text = line(body["text"]), role = body["role"];
  if (title.length < 5 || title.length > 80) throw new Refused(400, "Write your idea in 5 to 80 characters.");
  if (text.length > 600) throw new Refused(400, "Keep the details under 600 characters.");
  if (role !== "player" && role !== "developer") throw new Refused(400, "Choose Player or Developer.");
  const address = addressOf(request), token = body["token"];
  if (typeof token !== "string" || token === "" || !(await botCheck(token, address, env.TURNSTILE_SECRET))) throw new Refused(400, "The bot check did not pass. Try again.");
  const hash = await addressHash(request, env), now = Date.now();
  const saved = await env.DB.prepare("INSERT INTO ideas (id, title, text, role, address_hash, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM ideas WHERE address_hash = ? AND created_at > ?) < ?")
    .bind(uuidv7(now), title, text, role, hash, now, hash, now - DAY, POSTS_PER_DAY).run();
  if (saved.meta.changes === 0) throw new Refused(429, `You can post ${POSTS_PER_DAY} ideas a day. Come back tomorrow.`);
  return json({ ok: true }, 201);
}

export async function voteIdea({ request, env, params }: Context): Promise<Response> {
  const body = await readBody(request), id = params["id"], on = body["on"];
  if (typeof id !== "string" || typeof on !== "boolean") throw new Refused(400, "The vote is not valid.");
  const idea = await env.DB.prepare("SELECT status FROM ideas WHERE id = ? AND approved = 1").bind(id).first<{ status: Status }>();
  if (idea === null) throw new Refused(404, "This idea does not exist.");
  if (idea.status === "done") throw new Refused(409, "This idea is already done.");
  const known = voterOf(request), voter = known ?? crypto.randomUUID(), now = Date.now();
  if (on) {
    const hash = await addressHash(request, env);
    await env.DB.prepare("INSERT INTO votes (idea_id, voter, address_hash, created_at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM votes WHERE idea_id = ? AND address_hash = ?) < ? ON CONFLICT DO NOTHING")
      .bind(id, voter, hash, now, id, hash, VOTES_PER_ADDRESS).run();
  } else await env.DB.prepare("DELETE FROM votes WHERE idea_id = ? AND voter = ?").bind(id, voter).run();
  const row = await env.DB.prepare("SELECT COUNT(*) AS votes, MAX(voter = ?) AS mine FROM votes WHERE idea_id = ?").bind(voter, id).first<{ votes: number; mine: number | null }>();
  const cookie: Record<string, string> = known === null ? { "Set-Cookie": `voter=${voter}; Path=/api/ideas; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } : {};
  return json({ votes: row?.votes ?? 0, mine: row?.mine === 1 }, 200, cookie);
}

async function requireAdmin(request: Request, env: Env): Promise<null> {
  const given = (request.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (env.ADMIN_KEY.length < 32 || (await sha256(given)) !== (await sha256(env.ADMIN_KEY))) throw new Refused(401, "This action cannot be performed.");
  return null;
}

export async function adminList({ request, env }: Context): Promise<Response> {
  await requireAdmin(request, env);
  const { results } = await env.DB.prepare(`${SELECT} GROUP BY i.id ORDER BY i.approved, i.created_at DESC LIMIT 500`).bind("").all<Row>();
  return json({ ideas: results.map((r) => ({ ...toIdea(r), approved: r.approved === 1 })) });
}

export async function adminChange({ request, env }: Context): Promise<Response> {
  await requireAdmin(request, env);
  const body = await readBody(request), id = body["id"], action = body["action"];
  if (typeof id !== "string") throw new Refused(400, "Choose an idea.");
  const status = STATUSES.find((s) => s === action) ?? null;
  if (action === "delete") await env.DB.batch([env.DB.prepare("DELETE FROM votes WHERE idea_id = ?").bind(id), env.DB.prepare("DELETE FROM ideas WHERE id = ?").bind(id)]);
  else if (action === "approve") await env.DB.prepare("UPDATE ideas SET approved = 1 WHERE id = ?").bind(id).run();
  else if (status !== null) await env.DB.prepare("UPDATE ideas SET status = ? WHERE id = ?").bind(status, id).run();
  else throw new Refused(400, "That action is not known.");
  return json({ ok: true });
}

export const turnstile: BotCheck = async (token, address, secret) => {
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret, response: token, remoteip: address }) });
  if (!r.ok) throw new Error(`Bot check returned ${r.status}`);
  const body: unknown = await r.json();
  return isRecord(body) && body["success"] === true;
};
