/** Thin UCI wrapper around Stockfish running in a Web Worker. */
export interface Line { cp: number; mate: number | null; pv: string[] }

export class Engine {
  private w = new Worker("/engine/stockfish.js");
  private listeners = new Set<(line: string) => void>();
  private failed: Error | null = null;
  private rejecters = new Set<(e: Error) => void>();
  private queue: Promise<null> = Promise.resolve(null);

  constructor() {
    this.w.onmessage = (e) => this.listeners.forEach((f) => f(String(e.data)));
    this.w.onerror = (e) => {
      this.failed = new Error(e.message || "Engine failed to load");
      this.rejecters.forEach((r) => r(this.failed!));
    };
  }

  private run(cmds: string[], done: string, onLine?: (l: string) => void) {
    return new Promise<void>((resolve, reject) => {
      if (this.failed) return reject(this.failed);
      const finish = () => { this.listeners.delete(f); this.rejecters.delete(reject); };
      const f = (l: string) => {
        onLine?.(l);
        if (l.startsWith(done)) { finish(); resolve(); }
      };
      this.listeners.add(f);
      this.rejecters.add(reject);
      cmds.forEach((c) => this.w.postMessage(c));
    });
  }

  async init() {
    await this.run(["uci"], "uciok");
    await this.run(["setoption name MultiPV value 3", "isready"], "readyok");
  }

  /**
   * Best three lines, scored from White's point of view.
   * A fixed node count on a cleared hash gives the same answer every time, on any device.
   * Searches run one at a time. One that is no longer wanted when its turn comes returns no lines.
   */
  analyse(fen: string, nodes: number, wanted: () => boolean = () => true): Promise<Line[]> {
    const job = this.queue.then(() => (wanted() ? this.search(fen, nodes) : []));
    this.queue = job.then(() => null, () => null);
    return job;
  }

  private async search(fen: string, nodes: number): Promise<Line[]> {
    const sign = fen.split(" ")[1] === "w" ? 1 : -1;
    await this.run(["ucinewgame", "isready"], "readyok");
    const out: Line[] = [];
    await this.run([`position fen ${fen}`, `go nodes ${nodes}`], "bestmove", (l) => {
      const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)$/);
      if (!m || /(lower|upper)bound/.test(l)) return;
      const n = +m[3] * sign;
      const mate = m[2] === "mate" ? n : null;
      out[+m[1] - 1] = { cp: mate === null ? n : Math.sign(n) * (10000 - Math.abs(n)), mate, pv: m[4].trim().split(" ") };
    });
    return out;
  }

  close() { this.w.terminate(); }
}
