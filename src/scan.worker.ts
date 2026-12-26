import { firstPass, secondPass, type Reply, type Task } from "./scan";

self.onmessage = (e: MessageEvent<Task>) => {
  const t = e.data;
  let reply: Reply;
  try { reply = t.kind === "first" ? { id: t.id, kind: "first", value: firstPass(t.pgn, t.side, t.positions) } : { id: t.id, kind: "second", value: secondPass(t.tested) }; }
  catch (x) { reply = { id: t.id, kind: "error", message: x instanceof Error ? x.message : "The scan failed." }; }
  self.postMessage(reply);
};
