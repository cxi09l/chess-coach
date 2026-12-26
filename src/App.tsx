import { useEffect, useMemo, useRef, useState } from "react";
import Board from "./Board";
import { BADGE } from "./badges";
import { loadGame, review, terminal, type Position, type Rating, type Reviewed, type Step } from "./analyse";
import { advise, comment, optionTag } from "./coach";
import Import from "./Import";
import Trainer from "./Trainer";
import { add, due, fromReview, load, type Puzzle } from "./puzzles";
import { arrowsFor, loosePieces } from "./threats";
import { findOpening, loadBook, type Opening } from "./book";
import { Engine } from "./engine";
import { hush, moveSound, speak } from "./sound";
import { SAMPLE } from "./sample";

interface Result { moves: Reviewed[]; white: string; black: string; start: string; startCp: number; opening: Opening }
const saved = () => { try { return localStorage.getItem("pgn") ?? ""; } catch { return ""; } };
const showEval = (cp: number, mate: number | null) => (mate !== null ? (mate ? `Mate in ${Math.abs(mate)}` : "Checkmate") : `${cp > 0 ? "+" : ""}${(cp / 100).toFixed(1)}`);

export default function App() {
  const [pgn, setPgn] = useState(saved);
  const [speed, setSpeed] = useState(400_000);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [ply, setPly] = useState(0);
  const [side, setSide] = useState<"w" | "b">("w");
  const [line, setLine] = useState<{ key: string; start: string; steps: Step[]; at: number } | null>(null);
  const [voice, setVoice] = useState(true);
  const [arrows, setArrows] = useState(true);
  const [queue, setQueue] = useState<Puzzle[] | null>(null);
  const engine = useRef<Engine | null>(null);
  const job = useRef(0);
  useEffect(() => () => engine.current?.close(), []);

  async function run(text = pgn, as?: "w" | "b") {
    setError("");
    const id = ++job.current;
    try {
      const g = loadGame(text);
      try { localStorage.setItem("pgn", text); } catch { /* private mode */ }
      setRes(null); setProgress([0, g.fens.length]);
      if (!engine.current) { const e = new Engine(); engine.current = e; await e.init(); }
      const opening = findOpening(g.fens, await loadBook());
      const pos: Position[] = [];
      for (const fen of g.fens) {
        const end = terminal(fen);
        pos.push({ fen, lines: end ? [end] : await engine.current.analyse(fen, speed) });
        if (id !== job.current) return;
        setProgress([pos.length, g.fens.length]);
      }
      setRes({ moves: review(g.moves, pos, opening.plies), white: g.headers.White || "White", black: g.headers.Black || "Black", start: g.fens[0], startCp: pos[0].lines[0].cp, opening });
      setPly(0); setLine(null); if (as) setSide(as);
    } catch (e) {
      engine.current?.close(); engine.current = null;
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { if (id === job.current) setProgress(null); }
  }

  function go(n: number, sound = true) {
    if (!res) return;
    const p = Math.max(0, Math.min(res.moves.length, n));
    setPly(p); setLine(null); hush();
    if (p && sound) { moveSound(res.moves[p - 1].san); if (voice) speak(comment(res.moves[p - 1])); }
  }
  /** Next and Back walk the open variation first, then the game. */
  function step(d: 1 | -1) {
    if (!line) return go(ply + d);
    const at = line.at + d;
    if (at < 0) return setLine(null);
    if (at > line.steps.length) return;
    setLine({ ...line, at });
    if (at && d === 1) moveSound(line.steps[at - 1].san);
  }
  function open(key: string, start: string, steps: Step[]) {
    if (!steps.length) return;
    hush(); setLine({ key, start, steps, at: 1 }); moveSound(steps[0].san);
  }
  const shown = line ? line.steps[line.at - 1] : null;
  const m = res && ply ? res.moves[ply - 1] : null;
  const tips = useMemo(() => (res ? advise(res.moves, side) : null), [res, side]);

  const puzzles = useMemo(() => (res ? fromReview(res.moves, side, `${res.white} vs ${res.black}`) : []), [res, side]);
  const loose = useMemo(() => (m && arrows ? loosePieces(m.fen) : []), [m, arrows]);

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

  const evals = [res.startCp, ...res.moves.map((x) => x.cp)], X = (i: number) => (i / (evals.length - 1)) * 344 + 8, Y = (c: number) => 45 - Math.max(-8, Math.min(8, c / 100)) * 5;
  return (
    <main className="review" onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === "INPUT") return; if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
      <section>
        <div className="bar"><span>{side === "w" ? res.black : res.white}</span><b>{m ? showEval(m.cp, m.mate) : showEval(res.startCp, null)}</b></div>
        <Board fen={line ? shown?.fen ?? line.start : m?.fen ?? res.start} from={line ? shown?.from : m?.from} to={line ? shown?.to : m?.to} rating={line ? undefined : m?.rating} flip={side === "b"} arrows={!line && m && arrows ? arrowsFor(m) : []} rings={!line ? loose : []} />
        <div className="bar"><span>{side === "w" ? res.white : res.black}</span></div>
      </section>
      <div className="side">
      <section>
        <div className="now">
        <div className="two"><button onClick={() => step(-1)}>Back</button><button className="main" onClick={() => step(1)}>Next</button></div>
        <div className="say" aria-live="polite">
          {line ? <><strong>Variation, move {line.at} of {line.steps.length}</strong><p>{line.steps.map((s, i) => <span key={i} className={i === line.at - 1 ? "on" : ""}>{s.san} </span>)}</p></> : m ? <><strong>{m.label} · {m.rating}</strong><p>{comment(m)}</p>{m.loss >= 5 && m.rating !== "book" && <p className="line">Play instead: {m.bestLine.join(" ")}</p>}</> : <p>Press Next to start.</p>}
        </div>
        </div>
        <div className="tools"><button onClick={() => { setVoice(!voice); hush(); }}>{voice ? "Voice on" : "Voice off"}</button><button onClick={() => setArrows(!arrows)}>{arrows ? "Threats on" : "Threats off"}</button><button onClick={() => { hush(); setLine(null); setRes(null); }}>New game</button></div>
        {m && <>
          <h2>If not {m.label}, what else?</h2>
          {m.options.map((o, i) => <button key={i} className="opt" aria-pressed={line?.key === `o${i}`} onClick={() => open(`o${i}`, m.before, o.steps)}><b>{o.san}</b><span>{showEval(o.cp, o.mate)}</span><small>{optionTag(o)}: {o.steps.map((s) => s.san).join(" ")}</small></button>)}
          {m.reply.length > 0 && <button className="opt" aria-pressed={line?.key === "r"} onClick={() => open("r", m.fen, m.reply)}><b>What happens after {m.san}</b><span>{showEval(m.cp, m.mate)}</span><small>{m.reply.map((s) => s.san).join(" ")}</small></button>}
          {line && <button className="wide" onClick={() => setLine(null)}>Back to the game</button>}
        </>}
        {arrows && m && !line && <p className="line">Red arrow: strongest reply. Green arrow: the better move. Red ring: a piece under attack that is undefended or worth more than its attacker.</p>}
      </section>
      <section>
        <svg viewBox="0 0 360 90" className="graph" role="img" aria-label="Evaluation graph"><line x1="0" x2="360" y1="45" y2="45" stroke="currentColor" opacity=".3" /><polyline fill="none" stroke="#378ADD" strokeWidth="2" points={evals.map((c, i) => `${X(i)},${Y(c)}`).join(" ")} />
          {res.moves.filter((x) => x.loss >= 10).map((x) => <circle key={x.ply} cx={X(x.ply)} cy={Y(x.cp)} r="3.5" fill={BADGE[x.rating][1]} />)}<circle cx={X(ply)} cy={Y(evals[ply])} r="5" fill="#378ADD" /></svg>
        <label htmlFor="sl">Move</label><input id="sl" type="range" min={0} max={res.moves.length} value={ply} onChange={(e) => go(+e.target.value, false)} />
        {res.opening.name && <><h2>{res.opening.name}</h2><p className="line">{res.moves[res.opening.plies] ? `Known moves end at ${res.moves[res.opening.plies - 1].label}. ${res.moves[res.opening.plies].label} is the first move outside the opening book.` : "The whole game follows known moves."}</p></>}
        <h2>Coach report</h2>
        <div className="two"><button aria-pressed={side === "w"} onClick={() => setSide("w")}>{res.white}</button><button aria-pressed={side === "b"} onClick={() => setSide("b")}>{res.black}</button></div>
        {tips!.worst.map((t) => <button key={t.ply} className="tip" onClick={() => go(t.ply)}><span>Don't play <b>{t.dont}</b></span><span>Play <b>{t.play}</b></span><small>{t.why}</small></button>)}
        <ul>{tips!.habits.map((h) => <li key={h}>{h}</li>)}</ul>
        {puzzles.length > 0 && <button className="main wide" onClick={() => { hush(); add(puzzles); setQueue(puzzles); }}>Train on {puzzles.length} mistake{puzzles.length > 1 ? "s" : ""}</button>}
        <h2>Move ratings</h2>
        <table><thead><tr><th>Rating</th><th>{res.white}</th><th>{res.black}</th></tr></thead><tbody>
          {(Object.keys(BADGE) as Rating[]).map((r) => <tr key={r}><td><span className="badge" style={{ background: BADGE[r][1], color: BADGE[r][2] }}>{BADGE[r][0]}</span>{r}</td>{(["w", "b"] as const).map((c) => <td key={c}>{res.moves.filter((x) => x.color === c && x.rating === r).length}</td>)}</tr>)}
        </tbody></table>
        <p className="line">Engine: <a href="/engine/COPYING.txt">Stockfish, GPLv3</a></p>
      </section>
      </div>
    </main>
  );
}
