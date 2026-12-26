import type { Compute, Reply, Task } from "./scan";

type Wait = { done: (r: Reply) => void; fail: (e: Error) => void };
type Ask = Task extends infer T ? (T extends Task ? Omit<T, "id"> : never) : never;
let worker: Worker | null = null, next = 0;
const waiting = new Map<number, Wait>();

function start(): Worker {
  const w = new Worker(new URL("./scan.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e: MessageEvent<Reply>) => { waiting.get(e.data.id)?.done(e.data); waiting.delete(e.data.id); };
  w.onerror = (e) => { waiting.forEach((p) => p.fail(new Error(e.message || "The scan could not start."))); waiting.clear(); w.terminate(); worker = null; };
  return w;
}
function ask(task: Ask): Promise<Reply> {
  const w = (worker ??= start()), id = next++;
  return new Promise((done, fail) => { waiting.set(id, { done, fail }); w.postMessage({ ...task, id }); });
}
const problem = (r: Reply): Error => new Error(r.kind === "error" ? r.message : "The scan gave the wrong answer.");

/** The chess rules work of a scan, away from the page so scrolling stays smooth. */
export const inWorker: Compute = {
  first: async (pgn, side, positions) => { const r = await ask({ kind: "first", pgn, side, positions }); if (r.kind !== "first") throw problem(r); return r.value; },
  second: async (tested) => { const r = await ask({ kind: "second", tested }); if (r.kind !== "second") throw problem(r); return r.value; },
};
