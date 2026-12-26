/** Thin UCI wrapper around Stockfish running in a Web Worker. */
export interface Line { cp: number; mate: number | null; pv: string[] }

export class Engine {
  private w = new Worker("/engine/stockfish.js");
  private listeners = new Set<(line: string) => void>();
  private failed: Error | null = null;
  private rejecters = new Set<(e: Error) => void>();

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
   * With `only`, the search looks at just those moves (UCI notation).
   */
  async analyse(fen: string, nodes: number, only: string[]): Promise<Line[]> {
    const sign = fen.split(" ")[1] === "w" ? 1 : -1;
    await this.run(["ucinewgame", "isready"], "readyok");
    const out: Line[] = [];
    await this.run([`position fen ${fen}`, `go nodes ${nodes}${only.length ? ` searchmoves ${only.join(" ")}` : ""}`], "bestmove", (l) => {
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

/** Half the cores, so the computer stays usable. */
export const poolSize = (cores: number): number => Math.max(1, Math.min(4, Math.floor(cores / 2)));

export class EnginePool {
  private idle: Engine[];
  private waiting: ((e: Engine) => void)[] = [];

  private constructor(private engines: Engine[]) { this.idle = [...engines]; }

  static async start(size: number): Promise<EnginePool> {
    const engines = Array.from({ length: size }, () => new Engine());
    try { await Promise.all(engines.map((e) => e.init())); } catch (x) { engines.forEach((e) => e.close()); throw x; }
    return new EnginePool(engines);
  }

  private take(): Promise<Engine> {
    const e = this.idle.pop() ?? null;
    return e !== null ? Promise.resolve(e) : new Promise((resolve) => { this.waiting.push(resolve); });
  }

  private give(e: Engine) {
    const next = this.waiting.shift() ?? null;
    if (next !== null) next(e); else this.idle.push(e);
  }

  /** A search that is no longer wanted when its turn comes returns no lines. */
  async analyse(fen: string, nodes: number, only: string[], wanted: () => boolean): Promise<Line[]> {
    const e = await this.take();
    try { return wanted() ? await e.analyse(fen, nodes, only) : []; } finally { this.give(e); }
  }

  close() { this.engines.forEach((e) => e.close()); }
}
