import { Chess, type Move } from "chess.js";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { candidates, winChance, type Option, type Position, type Rating, type Reviewed, type Step } from "./analyse";
import { BADGE, RATINGS } from "./badges";
import Board from "./Board";
import type { Opening } from "./book";
import { advise, comment, INTRO, optionTag, showEval, tryComment } from "./coach";
import { playOut } from "./ending";
import type { Line } from "./engine";
import { allBrilliant, brilliantMoves, explain, outcome, rate, sacrifices } from "./idea";
import { fromReview, type Puzzle } from "./puzzles";
import { hush, moveSound, quiet, speak } from "./sound";
import { arrowsFor, loosePieces, type Arrow } from "./threats";
import ThemeButton from "./ThemeButton";
import { useMoves } from "./useMoves";
import { branch, previousFen, tryMove, variationFen, walk, type Variation } from "./variation";

export interface Result { moves: Reviewed[]; positions: Position[]; white: string; black: string; opening: Opening }
type Side = "w" | "b";
type Evals = Record<string, Line[]>;
interface Props {
  res: Result; startSide: Side;
  evaluate: (fen: string, only: string[], wanted: () => boolean) => Promise<Line[]>;
  onNew: () => void; onTrain: (p: Puzzle[]) => void;
}

const NO_LINES: Line[] = [], NO_MOVES: Option[] = [];
const BAD: Rating[] = ["mistake", "miss", "blunder"];
const toStep = (m: Move): Step => ({ san: m.san, from: m.from, to: m.to, fen: m.after });

function Badge({ rating }: { rating: Rating }) {
  const [symbol, background, color] = BADGE[rating];
  return <span className="badge" style={{ background, color }}>{symbol}</span>;
}

function Graph({ chances, moves, ply, onGo }: { chances: number[]; moves: Reviewed[]; ply: number; onGo: (n: number) => void }) {
  const n = moves.length;
  const points = chances.map((c, i) => `${i},${100 - c}`).join(" ");
  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onGo(Math.round(((e.clientX - r.left) / r.width) * n));
  };
  return (
    <div className="graph" role="slider" tabIndex={0} aria-label="Move" aria-valuemin={0} aria-valuemax={n} aria-valuenow={ply} aria-valuetext={ply > 0 ? moves.at(ply - 1)?.label ?? "" : "Start"}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }} onPointerMove={(e) => { if (e.buttons) scrub(e); }}>
      <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" aria-hidden="true">
        <polygon points={`0,50 ${points} ${n},50`} fill="var(--acc)" opacity=".16" />
        <line x1="0" x2={n} y1="50" y2="50" stroke="var(--mut)" opacity=".5" vectorEffect="non-scaling-stroke" />
        <polyline points={points} fill="none" stroke="var(--acc)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <u style={{ left: `${(ply / n) * 100}%` }} />
      {moves.filter((m) => BAD.includes(m.rating)).map((m) => <b key={m.ply} style={{ left: `${(m.ply / n) * 100}%`, top: `${100 - chances[m.ply]}%`, background: BADGE[m.rating][1] }} />)}
    </div>
  );
}

export default function Review({ res, startSide, evaluate, onNew, onTrain }: Props) {
  const { moves } = res;
  const [ply, setPly] = useState(0);
  const [side, setSide] = useState<Side>(startSide);
  const [line, setLine] = useState<Variation | null>(null);
  const [voice, setVoice] = useState(true);
  const [threats, setThreats] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [evals, setEvals] = useState<Evals>(() => Object.fromEntries(res.positions.map((p) => [p.fen, p.lines])));
  const [found, setFound] = useState<Record<string, Option[]>>({});
  const [panel, setPanel] = useState<"brilliant" | "checkmate" | null>(null);
  const [ending, setEnding] = useState<{ plies: number } | { note: string } | null>(null);
  const endingRun = useRef(0);
  const [finderError, setFinderError] = useState("");
  const [failed, setFailed] = useState<{ fen: string; message: string } | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const played = ply > 0 ? moves.at(ply - 1) ?? null : null;
  const gameFen = res.positions[ply].fen;
  const fen = line === null ? gameFen : variationFen(line);
  const step = line === null ? null : line.steps.at(line.at - 1) ?? null;
  const before = line === null ? null : previousFen(line);
  const legal = useMemo(() => new Chess(fen).moves({ verbose: true }), [fen]);
  const chances = useMemo(() => res.positions.map((p) => winChance(p.lines[0].cp)), [res]);
  const tips = useMemo(() => advise(moves, side), [moves, side]);
  const puzzles = useMemo(() => fromReview(moves, side, `${res.white} vs ${res.black}`), [moves, side, res]);

  const linesAt = (f: string): Line[] | null => evals[f] ?? null;
  const missing = [before, fen].find((f) => f !== null && linesAt(f) === null) ?? null;
  const wanted = useRef<string | null>(null);
  wanted.current = missing;

  useEffect(() => {
    if (missing === null) return;
    evaluate(missing, [], () => wanted.current === missing).then(
      (lines) => { if (lines.length) { setEvals((old) => ({ ...old, [missing]: lines })); setFailed(null); } },
      (e: unknown) => setFailed({ fen: missing, message: e instanceof Error ? e.message : "The engine stopped." }),
    );
  }, [missing]);

  const from = line === null ? played?.before ?? fen : before ?? fen;
  const toMove: Side = fen.split(" ")[1] === "w" ? "w" : "b";
  // The position where the chosen side decides: now, or just before the move on the board.
  const spot = toMove === side ? fen : from;
  const foundAt = (f: string): Option[] | null => found[f] ?? null;
  const unchecked = moves.filter((m) => m.color === side && foundAt(m.before) === null);
  const target = missing !== null ? null : [spot, from, fen, ...unchecked.map((m) => m.before)].find((f) => foundAt(f) === null) ?? null;
  const targetWanted = useRef<string | null>(null);
  targetWanted.current = target;
  useEffect(() => {
    if (target === null) return;
    const best = linesAt(target)?.at(0) ?? null, tries = sacrifices(target);
    if (best === null || !tries.length) { setFound((old) => ({ ...old, [target]: [] })); return; }
    evaluate(target, tries, () => targetWanted.current === target).then(
      (lines) => { if (lines.length) { setFound((old) => ({ ...old, [target]: brilliantMoves(target, best, lines) })); setFinderError(""); } },
      (e: unknown) => setFinderError(e instanceof Error ? e.message : "The engine stopped."),
    );
  }, [target]);

  const brilliantAt = (f: string): Option[] => allBrilliant(f, linesAt(f) ?? NO_LINES, foundAt(f) ?? NO_MOVES);

  const here = linesAt(fen)?.at(0) ?? null;
  const parent = before === null ? null : linesAt(before)?.at(0) ?? null;
  const verdict = step !== null && before !== null && here !== null ? rate(before, step, linesAt(before) ?? NO_LINES, foundAt(before) ?? NO_MOVES, here) : null;
  const instead: Option[] = before === null ? played?.options ?? [] : candidates(before, linesAt(before) ?? [], null);
  const next: Option[] = line === null ? [] : candidates(fen, linesAt(fen) ?? [], null);
  const best = instead.at(0) ?? null;
  const loss = line === null ? played?.loss ?? 0 : verdict?.loss ?? 0;
  const bestIsPlayed = best !== null && best.san === (step?.san ?? played?.san ?? null);
  const current = step?.san ?? played?.san ?? null;
  const brilliant = best === null || (line === null ? played?.rating : verdict?.rating) === "brilliant" ? null : brilliantAt(from).find((o) => o.san !== current) ?? null;
  const suggest = brilliant ?? (best !== null && !bestIsPlayed && loss >= 2 && (line !== null || played?.rating !== "book") ? best : null);
  const missedBrilliant = useMemo(() => moves.filter((m) => m.color === side && m.rating !== "brilliant").flatMap((m) => {
    const o = allBrilliant(m.before, evals[m.before] ?? NO_LINES, found[m.before] ?? NO_MOVES).find((x) => x.san !== m.san) ?? null;
    return o === null ? [] : [{ move: m, san: o.san }];
  }), [moves, side, evals, found]);
  const missedAt = new Map(missedBrilliant.map((b) => [b.move.ply, b.san]));
  const cp = here?.cp ?? parent?.cp ?? 0;

  const tryMover: Side = before !== null && before.split(" ")[1] === "b" ? "b" : "w";
  const said = verdict === null ? "" : tryComment(verdict, tryMover === side ? "YOU HAVE" : tryMover === "w" ? "WHITE HAS" : "BLACK HAS");
  const spoken = useRef("");
  useEffect(() => { speak(INTRO); }, []);
  useEffect(() => {
    if (line === null) { spoken.current = ""; return; }
    const brilliantNow = verdict?.rating === "brilliant";
    if (said === "" || spoken.current === fen || !voice || !(brilliantNow || (line.key === "mine" && line.at === line.steps.length))) return;
    spoken.current = fen;
    speak(said);
  }, [fen, said, voice, line]);

  const arrows = useMemo((): Arrow[] => {
    if (!threats) return [];
    if (line === null) return played === null ? [] : arrowsFor(played);
    const out: Arrow[] = [];
    const reply = next.at(0)?.steps.at(0) ?? null, better = suggest?.steps.at(0) ?? null;
    if (reply !== null) out.push({ from: reply.from, to: reply.to, kind: "reply" });
    if (better !== null) out.push({ from: better.from, to: better.to, kind: "better" });
    return out;
  }, [threats, line, played, evals, found]);
  const rings = useMemo(() => (threats && (played !== null || line !== null) ? loosePieces(fen) : []), [threats, played, line, fen]);

  function stopEnding() { endingRun.current++; setEnding(null); }
  function clear() { hush(); stopEnding(); }
  function go(n: number, sound: boolean = true) {
    const p = Math.max(0, Math.min(moves.length, n)), m = p > 0 ? moves.at(p - 1) ?? null : null;
    clear(); setPly(p); setLine(null);
    if (m !== null && sound) { moveSound(m.san); if (voice) speak(comment(m)); }
  }
  function jump(n: number, sound: boolean = true) { setPlaying(false); go(n, sound); }
  function show(v: Variation) {
    clear(); setPlaying(false); setLine(v);
    const s = v.steps.at(v.at - 1) ?? null;
    if (s !== null) moveSound(s.san);
  }
  function leave() { clear(); setLine(null); }
  function by(d: 1 | -1) {
    if (line === null) return jump(ply + d);
    const v = walk(line, d);
    if (v === null) return leave();
    if (v !== line) show(v);
  }
  function insteadLine(o: Option) {
    if (!o.steps.length) return;
    if (line === null) { if (played !== null) show(branch(null, played.before, o.steps, "engine")); return; }
    show(line.at === 1 ? branch(null, line.start, o.steps, "engine") : branch({ ...line, at: line.at - 1 }, line.start, o.steps, "engine"));
  }
  function make(m: Move) {
    const follows = line === null ? moves.at(ply) ?? null : null;
    if (follows !== null && follows.san === m.san) return jump(ply + 1);
    show(tryMove(line, fen, toStep(m)));
  }
  const board = useMoves(fen, legal, make);

  const keys = useRef(by);
  keys.current = by;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); keys.current(e.key === "ArrowRight" ? 1 : -1); }
      if (e.key === "Escape") { setPanel(null); leave(); }
    };
    window.addEventListener("keydown", press);
    return () => { window.removeEventListener("keydown", press); hush(); endingRun.current++; };
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (line !== null) {
      if (line.at >= line.steps.length) { setPlaying(false); return; }
      const ahead = setTimeout(() => {
        const s = line.steps.at(line.at) ?? null;
        setLine({ ...line, at: line.at + 1 });
        if (s !== null) moveSound(s.san);
      }, 1100);
      return () => clearTimeout(ahead);
    }
    if (ply >= moves.length) { setPlaying(false); return; }
    let live = true;
    const least = new Promise<null>((done) => { setTimeout(() => done(null), ply === 0 ? 300 : 1200); });
    void Promise.all([least, quiet()]).then(() => { if (live) go(ply + 1); });
    return () => { live = false; };
  }, [playing, ply, voice, line]);

  useEffect(() => {
    const box = list.current, on = box?.querySelector(".said.on") ?? null;
    if (box === null || on === null) return;
    const a = on.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.top < b.top + 40 || a.bottom > b.bottom - 40) box.scrollTop += a.top - b.top - b.height * 0.35;
  }, [ply, line]);

  const top = side === "w" ? res.black : res.white, bottom = side === "w" ? res.white : res.black;
  const who = played === null ? "" : played.color === side ? "You" : played.color === "w" ? res.white : res.black;
  const optionRow = (o: Option, at: string, key: string, open: () => void) => (
    <button key={key} className="alt" onClick={open}><b>{o.san}</b><span>{!o.played && brilliantAt(at).some((x) => x.san === o.san) ? "brilliant" : optionTag(o)}: {o.steps.slice(1).map((s) => s.san).join(" ")}</span><strong>{showEval(o.cp, o.mate)}</strong></button>
  );
  const skeleton = <div className="skeleton" aria-label="Checking the move"><i /><i /></div>;
  const moverChance = best === null ? 50 : from.split(" ")[1] === "w" ? winChance(best.cp) : 100 - winChance(best.cp);
  const title = brilliant !== null ? "A brilliant move was possible" : moverChance < 35 ? "Best defence in a hard position" : line === null ? `${who} should have played` : "Better here";
  const facts = (idea: string, leads: string) => <>
    {idea && <p><strong>The idea.</strong> {idea}</p>}
    {leads && <p><strong>Where it leads.</strong> {leads}</p>}
  </>;
  const better = suggest !== null && (
    <div className="better">
      <div className="row"><span>{title}</span><b>{suggest.san}</b>{brilliant !== null && <Badge rating="brilliant" />}<button onClick={() => insteadLine(suggest)}>Show me</button></div>
      {facts(explain(from, suggest.steps, true), outcome(from, suggest.steps, suggest.cp, suggest.mate))}
      <small>{suggest.steps.map((s) => s.san).join(" ")}</small>
    </div>
  );
  const spotFound = foundAt(spot), spotBrilliant = brilliantAt(spot).find((o) => spot === fen || o.san !== current) ?? null;
  const spotIsPlayed = spot !== fen && brilliantAt(spot).some((o) => o.san === current);
  const spotBest = candidates(spot, linesAt(spot) ?? [], null).at(0) ?? null;
  const spotOver = spot === fen && legal.length === 0;
  const playSpot = (o: Option) => (spot === fen ? show(branch(line, fen, o.steps, "engine")) : insteadLine(o));
  const finder = (
    <div className="finder" id="finder" role="region" aria-label="Brilliant move" aria-live="polite">
      <div className="row"><h2>{spot === fen ? `${side === toMove ? "Your move" : "The move"} after ${current ?? "the start"}` : `Instead of ${line === null ? played?.label ?? "" : current ?? ""}`}</h2><button className="mut" onClick={() => setPanel(null)}>Close</button></div>
      {spotOver ? <p>The game is over here.</p> : spotIsPlayed ? <p><Badge rating="brilliant" /> <strong>{current}</strong> is the brilliant move here.</p> : finderError ? <p className="err" role="alert">{finderError}</p> : spotFound === null && spotBrilliant === null ? skeleton : spotBrilliant === null ?
        <><p><strong>No brilliant move here.</strong> No sacrifice works in this position.</p>
          {spotBest !== null && <p>{spotBest.san === current && spot !== fen ? <>You played the best move, {spotBest.san}.</> : <>The best move is <button className="inline" onClick={() => playSpot(spotBest)}>{spotBest.san}</button>.</>}</p>}</> :
        <div className="better">
          <div className="row"><span>Play</span><b>{spotBrilliant.san}</b><Badge rating="brilliant" /><button onClick={() => playSpot(spotBrilliant)}>Show me</button></div>
          {facts(explain(spot, spotBrilliant.steps, true), outcome(spot, spotBrilliant.steps, spotBrilliant.cp, spotBrilliant.mate))}
        </div>}
    </div>
  );
  const winner = cp > 0 ? "White" : "Black";
  const mateNow = here?.mate ?? null, decided = mateNow !== null || Math.abs(cp) >= 300;
  async function showEnding() {
    const run = ++endingRun.current, wantedRun = () => run === endingRun.current;
    setEnding({ plies: 0 });
    const search = async (f: string): Promise<Line[]> => {
      const known = linesAt(f);
      if (known !== null) return known;
      const lines = await evaluate(f, [], wantedRun);
      if (lines.length) setEvals((old) => ({ ...old, [f]: lines }));
      return lines;
    };
    try {
      const end = await playOut(fen, search, wantedRun, (plies) => { if (wantedRun()) setEnding({ plies }); });
      if (end === null || !wantedRun()) return;
      if (end.result !== "checkmate") return setEnding({ note: end.result === "draw" ? "With best play this ends in a draw, not checkmate." : "No checkmate found, even after 60 moves each." });
      setPanel(null); show(branch(line, fen, end.steps, "checkmate")); setPlaying(true);
    } catch (e) { if (wantedRun()) setEnding({ note: e instanceof Error ? e.message : "The engine stopped." }); }
  }
  const checkmate = (
    <div className="finder" id="checkmate" role="region" aria-label="Way to checkmate" aria-live="polite">
      <div className="row"><h2>Way to checkmate from here</h2><button className="mut" onClick={() => { stopEnding(); setPanel(null); }}>Close</button></div>
      {legal.length === 0 ? <p>The game is over here.</p> : here === null ? skeleton : !decided ? <p><strong>No checkmate is close.</strong> Neither side is winning by enough yet ({showEval(cp, null)}).</p> : <>
        <p>{mateNow !== null ? <><strong>{winner} can force checkmate in {Math.abs(mateNow)}.</strong> The other side cannot stop it.</> : <><strong>{winner} is winning ({showEval(cp, null)}), but checkmate is not forced yet.</strong> This shows one way it can end when both sides play the engine's best moves.</>}</p>
        {ending !== null && "note" in ending ? <p>{ending.note}</p> : ending !== null ?
          <div className="row"><span>Finding the moves: {Math.ceil(ending.plies / 2)} so far</span><button className="btn" onClick={stopEnding}>Stop</button></div> :
          <button className="btn p" onClick={() => { void showEnding(); }}>Show the moves</button>}
      </>}
    </div>
  );
  const playedBrilliant = moves.filter((m) => m.color === side && m.rating === "brilliant");
  const brilliantList = <>
    <h2>Brilliant moves in this game</h2>
    {playedBrilliant.map((m) => <button key={m.ply} className="fix" onClick={() => jump(m.ply)}><span><Badge rating="brilliant" /> You played <b>{m.label}</b></span></button>)}
    {missedBrilliant.map((b) => <button key={b.move.ply} className="fix" onClick={() => jump(b.move.ply)}><span>You missed <b>{b.san}</b> instead of {b.move.label}</span></button>)}
    {unchecked.length > 0 ? <p className="mut">Checking {unchecked.length} more position{unchecked.length === 1 ? "" : "s"}.</p> : missedBrilliant.length === 0 && playedBrilliant.length === 0 && <p className="mut">No brilliant move was possible in this game.</p>}
  </>;
  const tried = step === null ? [] : [step, ...(next.at(0)?.steps ?? [])];
  const afterPlayed = played === null || !played.reply.length ? null : played;
  const nextPly = res.opening.plies, outside = moves.at(nextPly) ?? null, lastBook = nextPly > 0 ? moves.at(nextPly - 1) ?? null : null;

  return (
    <main className="rv">
      <div className="top">
        <section className="brd">
          <div className="name">{top}</div>
          <div className="evalbar" data-flip={side === "b"}><div style={{ height: `${winChance(cp)}%` }} /></div>
          <div className="holder">
            <Board fen={fen} from={step?.from ?? played?.from ?? ""} to={step?.to ?? played?.to ?? ""} {...(line === null ? played !== null && { rating: played.rating } : verdict !== null && { rating: verdict.rating })}
              flip={side === "b"} arrows={arrows} rings={rings} picked={board.picked} dots={board.dots} onSquare={board.onSquare} onGrab={board.onGrab} onDrop={board.onDrop} />
            {board.promotion}
          </div>
          <div className="name">{bottom}<span>{line === null ? "Drag any piece to try your own move" : "You are in a variation"}</span></div>
        </section>
        <div className="side">
          <section className="middle">
            {line !== null && step !== null && (
              <div className="try" aria-live="polite">
                <div className="row"><h2>{line.key === "mine" ? "Your variation" : line.key === "checkmate" ? "Way to checkmate" : "Engine line"}</h2><button className="btn" onClick={leave}>Back to the game</button></div>
                <div className="chips">{line.steps.map((s, i) => <button key={i} className={i === line.at - 1 ? "on" : ""} onClick={() => show({ ...line, at: i + 1 })}>{s.san}</button>)}</div>
                {failed !== null && failed.fen === missing ? <p className="err" role="alert">{failed.message}</p> : verdict === null ? skeleton :
                  <><p className="verdict"><Badge rating={verdict.rating} /> <strong>{step.san}</strong> {said}</p>{before !== null && facts(explain(before, tried, verdict.loss < 2), outcome(before, tried, verdict.cp, verdict.mate))}{better}</>}
                {next.length > 0 && <><h2>Best replies</h2>{next.map((o, i) => optionRow(o, fen, `n${i}`, () => show(branch(line, line.start, o.steps, line.key))))}</>}
              </div>
            )}
            <div className="talk" ref={list}>
              {ply === 0 && line === null && <p className="intro-line">{INTRO}</p>}
              {moves.map((m) => (
                <div key={m.ply} className={`said${m.ply === ply ? " on" : ""}`}>
                  <button onClick={() => jump(m.ply)}><strong>{m.label}</strong><Badge rating={m.rating} /><span>{comment(m)}{missedAt.has(m.ply) && <em className="missed"><Badge rating="brilliant" /> Missed: {missedAt.get(m.ply)}</em>}</span></button>
                  {m.ply === ply && line === null && better}
                </div>
              ))}
            </div>
          </section>
          <section className="right">
            {ply === 0 && line === null && brilliantList}
            {line === null && played !== null && <>
              <h2>Other choices for {played.label}</h2>
              {played.options.map((o, i) => optionRow(o, played.before, `o${i}`, () => insteadLine(o)))}
              {afterPlayed !== null && <button className="alt after" onClick={() => show(branch(null, afterPlayed.fen, afterPlayed.reply, "engine"))}><b>What happens next</b><strong>{showEval(afterPlayed.cp, afterPlayed.mate)}</strong><span>{afterPlayed.reply.map((s) => s.san).join(" ")}</span></button>}
            </>}
            <h2>Fix these first</h2>
            <div className="seg"><button aria-pressed={side === "w"} onClick={() => setSide("w")}>{res.white}</button><button aria-pressed={side === "b"} onClick={() => setSide("b")}>{res.black}</button></div>
            {tips.worst.map((t) => <button key={t.ply} className="fix" onClick={() => jump(t.ply)}><span><b>{t.play}</b> instead of {t.dont}</span><small>{t.why}</small></button>)}
            {ply > 0 && brilliantList}
            <h2>Habits</h2>
            <ul>{tips.habits.map((h) => <li key={h}>{h}</li>)}</ul>
            {puzzles.length > 0 && <button className="btn p wide" onClick={() => { hush(); onTrain(puzzles); }}>Learn from {puzzles.length} mistake{puzzles.length > 1 ? "s" : ""}</button>}
            {res.opening.name && <><h2>Opening</h2><p><b>{res.opening.name}</b></p><p className="mut">{outside === null ? "The whole game follows known moves." : lastBook === null ? "" : `Known moves end at ${lastBook.label}. ${outside.label} is the first move outside the opening book.`}</p></>}
            <h2>Move ratings</h2>
            <table><thead><tr><th>Rating</th><th>{res.white}</th><th>{res.black}</th></tr></thead><tbody>
              {RATINGS.map((r) => <tr key={r}><td><Badge rating={r} />{r}</td>{(["w", "b"] as const).map((c) => <td key={c}>{moves.filter((x) => x.color === c && x.rating === r).length}</td>)}</tr>)}
            </tbody></table>
            <h2>Arrows</h2>
            <button className="btn wide" aria-pressed={threats} onClick={() => setThreats(!threats)}>{threats ? "Hide arrows and rings" : "Show arrows and rings"}</button>
            <p className="mut">Green arrow: the better move. Red arrow: the strongest reply. Red ring: a piece under attack that is undefended or worth more than its attacker.</p>
            <p className="mut">Engine: <a href="/engine/COPYING.txt">Stockfish, GPLv3</a>. Pieces: <a href="/pieces/LICENSE.txt">Colin M.L. Burnett, GPLv2+</a></p>
          </section>
        </div>
      </div>
      <div className="player">
        {panel === "brilliant" && finder}{panel === "checkmate" && checkmate}
        <div className="row">
          <button className="btn s" aria-label="Previous move" onClick={() => by(-1)}>‹</button>
          <button className="btn p play" onClick={() => { if (playing) { setPlaying(false); hush(); } else { if (line === null) { if (ply >= moves.length) go(0); if (voice && (ply === 0 || ply >= moves.length)) speak(INTRO); } else if (line.at >= line.steps.length) setLine({ ...line, at: 1 }); setPlaying(true); } }}>{playing ? "Pause" : "Play"}</button>
          <button className="btn s" aria-label="Next move" onClick={() => by(1)}>›</button>
        </div>
        <Graph chances={chances} moves={moves} ply={ply} onGo={(n) => jump(n, false)} />
        <div className="row"><strong className="eval">{here === null ? "" : showEval(here.cp, here.mate)}</strong><button className="btn ask" aria-expanded={panel === "brilliant"} onClick={() => { stopEnding(); setPanel(panel === "brilliant" ? null : "brilliant"); }}>Brilliant move?{spotBrilliant !== null && <Badge rating="brilliant" />}</button><button className="btn" aria-expanded={panel === "checkmate"} onClick={() => { stopEnding(); setPanel(panel === "checkmate" ? null : "checkmate"); }}>Checkmate</button><button className="btn" onClick={() => { setVoice(!voice); hush(); }}>{voice ? "Voice on" : "Voice off"}</button><ThemeButton /><button className="btn" onClick={onNew}>New game</button></div>
      </div>
    </main>
  );
}
