import { Chess, type Move } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { playLine, toSan, type Option, type Step } from "./analyse";
import { BADGE } from "./badges";
import Board, { pieceUrl } from "./Board";
import { LEVELS, pickMove } from "./bot";
import { INTRO, tryComment } from "./coach";
import Dropdown, { type Choice as Row } from "./Dropdown";
import type { Line } from "./engine";
import { GAMBITS, type Gambit } from "./gambits";
import { rate } from "./idea";
import { hush, moveSound, speak } from "./sound";
import ThemeButton from "./ThemeButton";
import type { Arrow } from "./threats";
import { useMoves } from "./useMoves";

type Side = "w" | "b";
type Choice = Side | "random";
interface Props {
  search: (fen: string, nodes: number, wanted: () => boolean) => Promise<Line[]>;
  first: Gambit | null; onReview: (pgn: string, side: Side) => void; onExit: () => void;
}

const START = new Chess().fen(), COACH_NODES = 150_000, BOT_PAUSE = 500;
const CHOICES: { value: Choice; name: string; pieces: string[] }[] = [
  { value: "w", name: "White", pieces: ["K"] }, { value: "b", name: "Black", pieces: ["k"] }, { value: "random", name: "Random", pieces: ["K", "k"] },
];
const NO_LINES: Line[] = [], NO_MOVES: Option[] = [];
const pause = (ms: number) => new Promise<null>((done) => { setTimeout(() => done(null), ms); });

function replay(steps: Step[]): Chess {
  const g = new Chess();
  steps.forEach((s) => g.move(s.san));
  return g;
}

export function gamePgn(steps: Step[], side: Side, level: string, resigned: boolean): string {
  const g = replay(steps), youWhite = side === "w";
  const result = resigned ? (youWhite ? "0-1" : "1-0") : g.isCheckmate() ? (g.turn() === "w" ? "0-1" : "1-0") : g.isGameOver() ? "1/2-1/2" : "*";
  g.setHeader("White", youWhite ? "You" : `Stockfish (${level})`);
  g.setHeader("Black", youWhite ? `Stockfish (${level})` : "You");
  g.setHeader("Result", result);
  return g.pgn();
}

function verdictText(g: Chess, side: Side, resigned: boolean): { title: string; detail: string } {
  if (resigned) return { title: "Stockfish won", detail: "You resigned." };
  if (g.isCheckmate()) return g.turn() === side ? { title: "Stockfish won", detail: "Checkmate." } : { title: "You won", detail: "Checkmate." };
  const why = g.isStalemate() ? "Stalemate." : g.isThreefoldRepetition() ? "The same position came up three times." : g.isInsufficientMaterial() ? "Not enough pieces left to win." : "50 moves without a capture or pawn move.";
  return { title: "Draw", detail: why };
}

const OPENINGS: Row<string>[] = [
  { value: "", name: "Normal start", detail: "All pieces on their first squares" },
  ...GAMBITS.map((g) => ({ value: g.id, name: g.name, detail: `${g.text}. Played by ${g.side === "w" ? "White" : "Black"}` })),
];

export default function Play({ search, first, onReview, onExit }: Props) {
  const [started, setStarted] = useState(false);
  const [choice, setChoice] = useState<Choice>(first?.side ?? "w");
  const [opening, setOpening] = useState(first?.id ?? "");
  const [base, setBase] = useState(0);
  const [levelAt, setLevelAt] = useState(1);
  const [coach, setCoach] = useState(true);
  const [side, setSide] = useState<Side>("w");
  const [steps, setSteps] = useState<Step[]>([]);
  const [resigned, setResigned] = useState(false);
  const [asking, setAsking] = useState(false);
  const [hint, setHint] = useState(false);
  const [evals, setEvals] = useState<Record<string, Line[]>>({});
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const level = LEVELS[levelAt];
  const gambit = GAMBITS.find((g) => g.id === opening) ?? null, before = gambit?.steps ?? [];
  const game = useMemo(() => replay(steps), [steps]);
  const fen = steps.at(-1)?.fen ?? START, last = steps.at(-1) ?? null;
  const over = resigned || game.isGameOver(), myTurn = game.turn() === side;
  const legal = useMemo(() => (started && !over && myTurn ? game.moves({ verbose: true }) : []), [started, over, myTurn, game]);

  function add(s: Step) { setSteps([...steps, s]); setHint(false); setAsking(false); moveSound(s.san); }
  const moves = useMoves(fen, legal, (m: Move) => add({ san: m.san, from: m.from, to: m.to, fen: m.after }));

  useEffect(() => {
    if (!started || over || myTurn) return;
    let live = true;
    Promise.all([search(fen, level.nodes, () => live), pause(BOT_PAUSE)]).then(([lines]) => {
      if (!live) return;
      const uci = pickMove(fen, lines, level, Math.random);
      const s = uci === null ? null : playLine(fen, [uci], 1).at(0) ?? null;
      if (s !== null) add(s);
    }).catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : "The engine stopped."); });
    return () => { live = false; };
  }, [started, over, myTurn, fen, attempt]);

  const mineAt = steps.length - (last !== null && !myTurn ? 1 : 2);
  const mine = steps.at(mineAt) ?? null, mineStep = mineAt >= base ? mine : null;
  const beforeMine = mineAt > 0 ? steps[mineAt - 1].fen : START;
  const needed = started && coach && !over ? [...(mineStep === null ? [] : [beforeMine, mineStep.fen]), ...(myTurn ? [fen] : [])] : [];
  const missing = needed.find((f) => !(f in evals)) ?? null;
  const wanted = useRef<string | null>(null);
  wanted.current = missing;
  useEffect(() => {
    if (missing === null) return;
    search(missing, COACH_NODES, () => wanted.current === missing).then(
      (lines) => { if (lines.length) setEvals((old) => ({ ...old, [missing]: lines })); },
      (e: unknown) => setError(e instanceof Error ? e.message : "The engine stopped."),
    );
  }, [missing, attempt]);

  const b = mineStep === null ? null : evals[mineStep.fen]?.at(0) ?? null;
  const verdict = mineStep !== null && b !== null ? rate(beforeMine, mineStep, evals[beforeMine] ?? NO_LINES, NO_MOVES, b) : null;
  const said = verdict === null ? "" : tryComment(verdict, "YOU HAVE");
  const spoken = useRef("");
  useEffect(() => {
    if (!coach || over || said === "" || mineStep === null || spoken.current === mineStep.fen) return;
    spoken.current = mineStep.fen;
    speak(said);
  }, [said, coach, over, mineStep?.fen]);
  useEffect(() => hush, []);

  const bestNow = myTurn ? evals[fen]?.at(0) ?? null : null;
  const bestSan = bestNow === null ? null : toSan(fen, bestNow.pv, 1).at(0) ?? null, bestStep = bestNow === null ? null : playLine(fen, bestNow.pv, 1).at(0) ?? null;
  const arrows: Arrow[] = hint && bestStep !== null ? [{ from: bestStep.from, to: bestStep.to, kind: "better" }] : [];

  useEffect(() => { const box = list.current; if (box !== null) box.scrollTop = box.scrollHeight; }, [steps]);

  function start() {
    setSide(choice === "random" ? (Math.random() < 0.5 ? "w" : "b") : choice);
    setSteps(before); setBase(before.length); setResigned(false); setHint(false); setAsking(false); setError(""); setStarted(true);
    if (coach) speak(INTRO);
  }
  function takeBack() { setSteps(steps.slice(0, Math.max(base, mineAt))); setHint(false); setAsking(false); }

  if (!started) return (
    <main className="st">
      <section className="stage"><Board fen={before.at(-1)?.fen ?? START} from={before.at(-1)?.from ?? ""} to={before.at(-1)?.to ?? ""} flip={choice === "b"} /><p>{gambit === null ? level.name : `${gambit.name}: ${gambit.text}`}</p></section>
      <section className="panel"><ThemeButton /><div className="col">
        <div><button className="link" onClick={onExit}>Back</button><h1>Play Stockfish</h1><p className="lead">Play a full game. The coach reviews it when you finish.</p></div>
        <div><h2>Start from</h2><Dropdown label="Start from" choices={OPENINGS} value={opening} disabled={false} opensUp={false}
          onChange={(id) => { setOpening(id); const g = GAMBITS.find((x) => x.id === id) ?? null; if (g !== null) setChoice(g.side); }} /></div>
        <div><h2>Your colour</h2><div className="sides">{CHOICES.map((c) => <button key={c.value} aria-pressed={choice === c.value} onClick={() => setChoice(c.value)}><span>{c.pieces.map((p) => <img key={p} alt="" src={pieceUrl(p)} />)}</span>{c.name}</button>)}</div></div>
        <div><label htmlFor="strength">Strength: {level.name}</label><input id="strength" type="range" min={0} max={LEVELS.length - 1} value={levelAt} aria-valuetext={level.name} onChange={(e) => setLevelAt(+e.target.value)} />
          <div className="ends"><span>Easier</span><span>{level.detail}</span><span>Harder</span></div></div>
        <button className="switch" role="switch" aria-checked={coach} onClick={() => setCoach(!coach)}><span><b>Coach during the game</b><small>Rates each move out loud, and gives hints</small></span><i /></button>
        <button className="btn p" onClick={start}>Start game</button>
      </div></section>
    </main>
  );

  const [symbol, background, color] = verdict === null ? ["", "", ""] : BADGE[verdict.rating];
  const end = over ? verdictText(game, side, resigned) : null;
  return (
    <main className="st">
      <section className="stage playing">
        <div className="name">Stockfish<span>{level.name}{!over && !myTurn ? ", thinking" : ""}</span></div>
        <div className="holder"><Board fen={fen} from={last?.from ?? ""} to={last?.to ?? ""} flip={side === "b"} arrows={arrows} {...(verdict !== null && last === mineStep && { rating: verdict.rating })} picked={moves.picked} dots={moves.dots} onSquare={moves.onSquare} onGrab={moves.onGrab} onDrop={moves.onDrop} />{moves.promotion}</div>
        <div className="name">You<span>{over ? "" : myTurn ? (game.inCheck() ? "Your move. You are in check." : "Your move") : ""}</span></div>
      </section>
      <section className="panel"><ThemeButton /><div className="col game">
        {end !== null ? <div><h1>{end.title}</h1><p className="lead">{end.detail}</p></div> : (
          <div className="coach" aria-live="polite">
            {!coach ? <p>The coach is quiet. You get the full review after the game.</p> : mineStep === null ? <p>{INTRO}</p> :
              verdict === null ? <div className="skeleton" aria-label="Checking your move"><i /><i /></div> :
                <p><span className="badge" style={{ background, color }}>{symbol}</span> <b>{mineStep.san}</b> {said}</p>}
            {hint && <p className="hinted">{bestSan === null ? "Looking for the best move." : `Hint: ${bestSan} is the best move here.`}</p>}
          </div>
        )}
        {error && <p className="err" role="alert">{error} <button className="link" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Try again</button></p>}
        <div className="moves" ref={list}>{steps.map((s, i) => <span key={i} className={i === steps.length - 1 ? "on" : ""}>{i % 2 === 0 && <em>{i / 2 + 1}.</em>} {s.san}</span>)}</div>
        {end !== null ? <>
          <button className="btn p" disabled={steps.length <= base} onClick={() => onReview(gamePgn(steps, side, level.name, resigned), side)}>Review this game</button>
          <div className="row"><button className="btn grow" onClick={start}>Play again</button><button className="btn grow" onClick={() => setStarted(false)}>Change settings</button><button className="btn grow" onClick={onExit}>Home</button></div>
        </> : asking ? (
          <div className="row"><b className="grow">Resign this game?</b><button className="btn" onClick={() => setAsking(false)}>Keep playing</button><button className="btn" onClick={() => { setResigned(true); setAsking(false); }}>Resign</button></div>
        ) : (
          <div className="row">{coach && <button className="btn grow" disabled={!myTurn} aria-pressed={hint} onClick={() => setHint(!hint)}>Hint</button>}<button className="btn grow" disabled={mineStep === null} onClick={takeBack}>Take back</button><button className="btn grow" onClick={() => setAsking(true)}>Resign</button></div>
        )}
      </div></section>
    </main>
  );
}
