import { afterEach, expect, it, vi } from "vitest";
import { EnginePool, poolSize } from "../src/engine";
afterEach(() => vi.unstubAllGlobals());

let busy = 0, peak = 0, searches = 0;
class FakeWorker {
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  private fen = "";
  private say(data: string, wait: number) { setTimeout(() => this.onmessage?.({ data }), wait); }
  postMessage(c: string) {
    if (c === "uci") this.say("uciok", 0);
    if (c === "isready") this.say("readyok", 0);
    if (c.startsWith("position fen ")) this.fen = c.slice(13);
    if (c.startsWith("go")) {
      busy++; searches++; peak = Math.max(peak, busy);
      const n = this.fen.split(" ")[5];
      setTimeout(() => { busy--; this.say(`info depth 1 multipv 1 score cp ${n} nodes 1 pv e2e4`, 0); this.say("bestmove e2e4", 0); }, 5);
    }
  }
  terminate() { this.onmessage = null; }
}
const fen = (n: number) => `8/8/8/8/8/8/8/8 w - - 0 ${n}`;

it("shares positions between engines and keeps each result with its position", async () => {
  vi.stubGlobal("Worker", FakeWorker); peak = 0;
  const pool = await EnginePool.start(3);
  const out = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((n) => pool.analyse(fen(n), 10, [], () => true)));
  expect(out.map((l) => l[0].cp)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(peak).toBe(3);
  pool.close();
});
it("skips a search that is no longer wanted", async () => {
  vi.stubGlobal("Worker", FakeWorker); searches = 0;
  const pool = await EnginePool.start(1);
  expect(await pool.analyse(fen(1), 10, [], () => false)).toEqual([]);
  expect(searches).toBe(0);
  pool.close();
});
it("leaves cores free", () => expect([1, 2, 4, 8, 16].map(poolSize)).toEqual([1, 1, 2, 4, 4]));
