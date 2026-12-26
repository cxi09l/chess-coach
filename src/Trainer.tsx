import { Chess, type Square } from "chess.js";
import { useMemo, useState } from "react";
import Board from "./Board";
import { grade, load, save, type Puzzle } from "./puzzles";
import ThemeButton from "./ThemeButton";
import { moveSound } from "./sound";

export default function Trainer({ queue, onExit }: { queue: Puzzle[]; onExit: () => void }) {
  const [list, setList] = useState(queue);
  const [n, setN] = useState(0);
  const [pick, setPick] = useState("");
  const [clean, setClean] = useState(true);
  const [note, setNote] = useState("");
  const [hint, setHint] = useState(false);
  const [done, setDone] = useState<{ fen: string; from: string; to: string } | null>(null);
  const p = list[n];
  const legal = useMemo(() => (p ? new Chess(p.fen).moves({ verbose: true }) : []), [p]);

  if (!p) return <main className="intro"><h1>All done</h1><p>{queue.length} position{queue.length === 1 ? "" : "s"} practised. The ones you solved come back in a few days.</p><button className="main" onClick={onExit}>Finish</button></main>;

  const answer = legal.find((m) => m.san === p.answers[0]);
  function finish(m: { after: string; from: string; to: string; san: string }, ok: boolean) {
    setDone({ fen: m.after, from: m.from, to: m.to }); setPick(""); setHint(false); moveSound(m.san);
    save(grade(load(), p.fen, ok));
    if (!ok) setList((l) => [...l, p]);
  }
  function tap(sq: string) {
    if (done) return;
    if (!legal.some((m) => m.from === pick && m.to === sq)) return setPick(legal.some((m) => m.from === sq) ? sq : "");
    attempt(pick, sq);
  }
  function attempt(from: string, to: string) {
    const tries = legal.filter((m) => m.from === from && m.to === to);
    const right = tries.find((m) => p.answers.includes(m.san));
    if (right) { setNote(`${right.san} is right! ${clean ? "Clean solve." : "This one will come back."}`); return finish(right, clean); }
    setClean(false); setPick("");
    setNote(tries[0].san === p.played ? `${tries[0].san} is what was played. That was the mistake!` : `${tries[0].san} is not it. Try again.`);
  }
  function drop(from: string, to: string) {
    if (!done && legal.some((m) => m.from === from && m.to === to)) attempt(from, to);
    else setPick("");
  }
  function next() { setN(n + 1); setDone(null); setClean(true); setNote(""); setPick(""); setHint(false); }

  return (
    <main className="intro">
      <div className="bar"><span>Position {n + 1} of {list.length}</span><span>{p.game}</span><ThemeButton /></div>
      <h1 className="small">{p.side === "w" ? "White" : "Black"} to play. Find a better move than {p.played}.</h1>
      <Board fen={done?.fen ?? p.fen} from={done?.from} to={done?.to} flip={p.side === "b"} onSquare={tap} onGrab={(sq) => setPick(!done && legal.some((m) => m.from === sq) ? sq : "")} onDrop={drop} picked={pick} dots={done ? [] : legal.filter((m) => m.from === pick).map((m) => m.to as Square)} rings={hint && answer ? [answer.from] : []} />
      <p className="note" aria-live="polite">{note || "Drag a piece, or tap it and then tap where it goes."}</p>
      {done ? <><p className="line">Main line: {p.line.join(" ")}</p><button className="main" onClick={next}>Next position</button></> :
        <div className="two"><button onClick={() => { setHint(true); setClean(false); }}>Hint</button><button onClick={() => { if (answer) { setNote(`The answer is ${answer.san}.`); setClean(false); finish(answer, false); } }}>Show answer</button></div>}
      <button onClick={onExit}>Stop learning</button>
    </main>
  );
}
