import type { Idea, Status } from "../../server/ideas";
export type { Idea, Status };
export type ManagedIdea = Idea & { approved: boolean };
export const STATUS_NAME: Record<Status, string> = { open: "Open for votes", next: "Next", building: "Building now", done: "Done" };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isStatus = (v: unknown): v is Status => typeof v === "string" && v in STATUS_NAME;

function readIdea(v: unknown): Idea | null {
  if (!isRecord(v)) return null;
  const { id, title, text, role, status, votes, mine, createdAt } = v;
  return typeof id === "string" && typeof title === "string" && typeof text === "string" && typeof role === "string" && isStatus(status) && typeof votes === "number" && typeof mine === "boolean" && typeof createdAt === "number"
    ? { id, title, text, role, status, votes, mine, createdAt } : null;
}

async function call(path: string, init: RequestInit): Promise<Record<string, unknown>> {
  let r: Response;
  try { r = await fetch(path, init); } catch { throw new Error("Could not reach the site. Check your connection and try again."); }
  const body: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const message = isRecord(body) && typeof body["error"] === "string" ? body["error"] : "Something went wrong. Try again.";
    throw new Error(r.status >= 500 && isRecord(body) && typeof body["reference"] === "string" ? `${message} Reference: ${body["reference"]}` : message);
  }
  if (!isRecord(body)) throw new Error("The site sent an answer that cannot be read.");
  return body;
}
const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const listOf = (body: Record<string, unknown>): unknown[] => { if (!Array.isArray(body["ideas"])) throw new Error("The site sent an answer that cannot be read."); return body["ideas"]; };

export async function getIdeas(): Promise<Idea[]> {
  return listOf(await call("/api/ideas", {})).flatMap((v) => readIdea(v) ?? []);
}
export async function sendIdea(idea: { title: string; text: string; role: string; token: string }): Promise<null> {
  await call("/api/ideas", post(idea));
  return null;
}
export async function sendVote(id: string, on: boolean): Promise<{ votes: number; mine: boolean }> {
  const { votes, mine } = await call(`/api/ideas/${id}/vote`, post({ on }));
  if (typeof votes !== "number" || typeof mine !== "boolean") throw new Error("The site sent an answer that cannot be read.");
  return { votes, mine };
}
export async function getManaged(key: string): Promise<ManagedIdea[]> {
  return listOf(await call("/api/admin/ideas", { headers: { Authorization: `Bearer ${key}` } })).flatMap((v) => {
    const idea = readIdea(v);
    return idea === null ? [] : [{ ...idea, approved: isRecord(v) && v["approved"] === true }];
  });
}
export async function manage(key: string, id: string, action: Status | "approve" | "delete"): Promise<null> {
  await call("/api/admin/ideas", post({ id, action }, { Authorization: `Bearer ${key}` }));
  return null;
}
