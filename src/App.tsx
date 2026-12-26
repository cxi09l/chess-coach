import { useEffect, useRef, useState } from "react";
import { loadGame, review, terminal } from "./analyse";
import { findOpening, loadBook } from "./book";
import { playLink, type Gambit } from "./gambits";
import { EnginePool, poolSize, type Line } from "./engine";
import { add, due, load, type Puzzle } from "./puzzles";
import Play from "./Play";
import Review, { type Result } from "./Review";
import { SCAN_NODES } from "./scan";
import { unlockOnTap } from "./sound";
import Start from "./Start";
import { loadResult, pruneResults, resultKey, saveResult } from "./store";
import Trainer from "./Trainer";

const saved = () => { try { return localStorage.getItem("pgn") ?? ""; } catch { return ""; } };

export default function App() {
  const [pgn, setPgn] = useState(saved);
  const [speed, setSpeed] = useState(400_000);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [side, setSide] = useState<"w" | "b">("w");
  const [playing, setPlaying] = useState<{ gambit: Gambit | null } | null>(() => playLink(location.hash));
  useEffect(() => {
    const read = () => { const link = playLink(location.hash); if (link !== null) setPlaying(link); };
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const [queue, setQueue] = useState<Puzzle[] | null>(null);
  const engine = useRef<Promise<EnginePool> | null>(null);
  const job = useRef(0);
  const stopEngine = () => { engine.current?.then((e) => e.close(), () => null); engine.current = null; };
  useEffect(() => { void pruneResults(); return stopEngine; }, []);
  useEffect(unlockOnTap, []);

  async function search(fen: string, nodes: number, only: string[], wanted: () => boolean): Promise<Line[]> {
    const end = terminal(fen);
    if (end !== null) return [end];
    const key = resultKey(fen, nodes, only);
    // A quick scan is happy with any deeper result that is already saved.
    for (const n of nodes === SCAN_NODES ? [400_000, 1_200_000, 150_000, nodes] : [nodes]) {
      const saved = await loadResult(resultKey(fen, n, only));
      if (saved !== null) return saved;
    }
    if (!wanted()) return [];
    const pool = (engine.current ??= EnginePool.start(poolSize(navigator.hardwareConcurrency)));
    try {
      const lines = await (await pool).analyse(fen, nodes, only, wanted);
      if (lines.length) void saveResult(key, lines);
      return lines;
    } catch (e) { if (engine.current === pool) stopEngine(); throw e; }
  }

  const evaluate = (fen: string, only: string[], wanted: () => boolean) => search(fen, speed, only, wanted);

  async function run(text: string, as: "w" | "b") {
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
        const lines = await evaluate(fen, [], current);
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
  if (playing !== null) {
    const leave = () => { setPlaying(null); history.replaceState(null, "", location.pathname); };
    return <Play key={playing.gambit?.id ?? ""} first={playing.gambit} search={(fen, nodes, wanted) => search(fen, nodes, [], wanted)} onExit={leave} onReview={(text, as) => { leave(); setPgn(text); void run(text, as); }} />;
  }
  if (res === null) {
    const waiting = due(load());
    return <Start savedPgn={pgn} level={speed} onLevel={setSpeed} progress={progress} error={error} dueCount={waiting.length} scan={(fen, only, wanted) => search(fen, SCAN_NODES, only, wanted)}
      onRun={(text, as) => { setPgn(text); void run(text, as); }} onStop={() => { job.current++; setProgress(null); }} onLearn={() => setQueue(waiting)} onPlay={() => setPlaying({ gambit: null })} />;
  }

  return <Review res={res} startSide={side} evaluate={evaluate} onNew={() => setRes(null)} onTrain={(p) => { add(p); setQueue(p); }} />;
}
