import { useEffect, useRef, useState } from "react";
import { loadGame, review, terminal } from "./analyse";
import { findOpening, loadBook } from "./book";
import { EnginePool, poolSize, type Line } from "./engine";
import Import from "./Import";
import { add, due, load, type Puzzle } from "./puzzles";
import Review, { type Result } from "./Review";
import { SAMPLE } from "./sample";
import Trainer from "./Trainer";

const saved = () => { try { return localStorage.getItem("pgn") ?? ""; } catch { return ""; } };

export default function App() {
  const [pgn, setPgn] = useState(saved);
  const [speed, setSpeed] = useState(400_000);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [side, setSide] = useState<"w" | "b">("w");
  const [queue, setQueue] = useState<Puzzle[] | null>(null);
  const engine = useRef<Promise<EnginePool> | null>(null);
  const job = useRef(0);
  const stopEngine = () => { engine.current?.then((e) => e.close(), () => null); engine.current = null; };
  useEffect(() => stopEngine, []);

  async function evaluate(fen: string, wanted: () => boolean): Promise<Line[]> {
    const end = terminal(fen);
    if (end !== null) return [end];
    const pool = (engine.current ??= EnginePool.start(poolSize(navigator.hardwareConcurrency)));
    try { return await (await pool).analyse(fen, speed, wanted); } catch (e) { if (engine.current === pool) stopEngine(); throw e; }
  }

  async function run(text: string = pgn, as: "w" | "b" = "w") {
    setError("");
    const id = ++job.current;
    try {
      const g = loadGame(text);
      try { localStorage.setItem("pgn", text); } catch { /* private mode */ }
      setRes(null); setProgress([0, g.fens.length]);
      const opening = findOpening(g.fens, await loadBook());
      const current = () => id === job.current;
      let finished = 0;
      const positions = await Promise.all(g.fens.map(async (fen) => {
        const lines = await evaluate(fen, current);
        if (current()) setProgress([++finished, g.fens.length]);
        return { fen, lines };
      }));
      if (!current()) return;
      setSide(as);
      setRes({ moves: review(g.moves, positions, opening.plies), positions, white: g.headers.White || "White", black: g.headers.Black || "Black", opening });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { if (id === job.current) setProgress(null); }
  }

  if (queue) return <Trainer queue={queue} onExit={() => setQueue(null)} />;
  const waiting = res ? [] : due(load());
  if (!res) return (
    <main className="intro">
      <h1>Chess Coach</h1>
      <p>Paste a game. Get every move rated, what you should have played, and a coach who tells you off.</p>
      {waiting.length > 0 && !progress && <button onClick={() => setQueue(waiting)}>Train {waiting.length} due mistake{waiting.length > 1 ? "s" : ""}</button>}
      <Import busy={!!progress} onPick={(g) => { setPgn(g.pgn); run(g.pgn, g.side); window.scrollTo(0, document.body.scrollHeight); }} />
      <h2>Or paste a game</h2>
      <label htmlFor="pgn">Game PGN</label>
      <textarea id="pgn" rows={10} value={pgn} onChange={(e) => setPgn(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6 ..." />
      <label htmlFor="speed">Analysis</label>
      <select id="speed" value={speed} onChange={(e) => setSpeed(+e.target.value)}><option value={150_000}>Quick</option><option value={400_000}>Normal</option><option value={1_200_000}>Deep</option></select>
      {error && <p className="err" role="alert">{error}</p>}
      {progress ? <><progress value={progress[0]} max={progress[1]} /><p>Position {progress[0]} of {progress[1]}</p></> :
        <div className="two"><button className="main" onClick={() => run()}>Analyse game</button><button onClick={() => setPgn(SAMPLE)}>Use a sample</button></div>}
    </main>
  );

  return <Review res={res} startSide={side} evaluate={evaluate} onNew={() => setRes(null)} onTrain={(p) => { add(p); setQueue(p); }} />;
}
