import { Chess } from "chess.js";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { loadGame } from "./analyse";
import Board from "./Board";
import Dropdown, { type Choice } from "./Dropdown";
import { fetchGames, olderThan, type GamePage, type Listed, type Site } from "./games";
import type { Line } from "./engine";
import ThemeButton from "./ThemeButton";
import { SAMPLE } from "./sample";
import { lastUser, loadPlayer, rememberUser, savePlayer } from "./store";
import { loadScans, matches, saveScans, scanGame, type Filter, type Scan } from "./scan";
import { inWorker } from "./scanWorker";

type Side = "w" | "b";
type Tab = "mine" | "paste";
export interface Preview { fens: string[]; last: { from: string; to: string }; title: string; black: string }

/** A pasted game is seen from White unless Black is the visitor. */
export const pastedSide = (game: Preview | null, user: string): Side => (game !== null && user.trim() !== "" && game.black.toLowerCase() === user.trim().toLowerCase() ? "b" : "w");

interface Props {
  savedPgn: string; level: number; onLevel: (n: number) => void;
  progress: [number, number] | null; error: string; dueCount: number;
  scan: (fen: string, only: string[], wanted: () => boolean) => Promise<Line[]>;
  onRun: (pgn: string, side: Side) => void; onStop: () => void; onLearn: () => void; onPlay: () => void;
}
interface Memory { site: Site; user: string; games: Listed[] | null; older: GamePage["older"]; picked: number }

const SITES: Choice<Site>[] = [
  { value: "chesscom", name: "Chess.com", detail: "Your newest games first" },
  { value: "lichess", name: "Lichess", detail: "Your newest games first" },
];
const LEVELS: Choice<number>[] = [
  { value: 150_000, name: "Quick", detail: "Fastest, less exact" },
  { value: 400_000, name: "Normal", detail: "Good for most games" },
  { value: 1_200_000, name: "Deep", detail: "Slowest, most exact" },
];
const EMPTY = new Chess().fen();

// Kept outside the component so the list survives going back from a review.
let memory: Memory = { site: "chesscom", user: "", games: null, older: null, picked: 0 };

/** Null when the text is not a readable game. */
export function preview(pgn: string): Preview | null {
  try {
    const g = loadGame(pgn), last = g.moves[g.moves.length - 1], n = Math.ceil(g.moves.length / 2);
    return { fens: g.fens, last: { from: last.from, to: last.to }, title: `${g.headers["White"] ?? "White"} vs ${g.headers["Black"] ?? "Black"}, ${n} move${n === 1 ? "" : "s"}`, black: g.headers["Black"] ?? "" };
  } catch { return null; }
}

export default function Start({ savedPgn, level, onLevel, progress, error, dueCount, scan, onRun, onStop, onLearn, onPlay }: Props) {
  const [tab, setTab] = useState<Tab>(memory.games === null && savedPgn && lastUser().user === "" ? "paste" : "mine");
  const [text, setText] = useState(savedPgn);
  const [site, setSite] = useState(() => (memory.user ? memory.site : lastUser().site));
  const [user, setUser] = useState(() => memory.user || lastUser().user);
  const [games, setGames] = useState(memory.games);
  const [older, setOlder] = useState<GamePage["older"]>(() => memory.older);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [picked, setPicked] = useState(memory.picked);
  const [loading, setLoading] = useState(false);
  const [importError, setImportError] = useState("");
  const [scans, setScans] = useState(loadScans);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("all");

  const chosen = games === null ? null : games.at(picked) ?? null;
  const pgn = tab === "paste" ? text : chosen === null ? "" : chosen.pgn;
  const game = useMemo(() => (pgn.trim() ? preview(pgn) : null), [pgn]);
  const side: Side = tab === "mine" && chosen !== null ? chosen.side : pastedSide(game, user);
  const busy = progress !== null;
  const fen = game === null ? EMPTY : progress === null ? game.fens[game.fens.length - 1] : game.fens[Math.min(progress[0], game.fens.length - 1)];
  const mark = game !== null && !busy ? game.last : { from: "", to: "" };

  const waiting = games === null || busy ? null : games.find((g) => !(g.id in scans) && !skipped.includes(g.id)) ?? null;
  useEffect(() => {
    if (waiting === null) return;
    let live = true;
    const wanted = () => live;
    scanGame(waiting.pgn, waiting.side, (f, only) => scan(f, only, wanted), wanted, inWorker).then(
      (found) => { if (found !== null) setScans((old) => { const all = { ...old, [waiting.id]: found }; saveScans(all); return all; }); },
      () => { if (live) setSkipped((old) => [...old, waiting.id]); },
    );
    return () => { live = false; };
  }, [waiting?.id]);
  const scanOf = (g: Listed): Scan | null => scans[g.id] ?? null;
  const scanned = games === null ? 0 : games.filter((g) => scanOf(g) !== null || skipped.includes(g.id)).length;
  const count = (f: Filter): string => { const n = games === null ? 0 : games.filter((g) => matches(scanOf(g), f)).length; return `${n} game${n === 1 ? "" : "s"}`; };
  const filters: Choice<Filter>[] = [
    { value: "all", name: "All games", detail: count("all") }, { value: "played", name: "Brilliant move played", detail: count("played") },
    { value: "missed", name: "Brilliant move missed", detail: count("missed") }, { value: "blunders", name: "With blunders", detail: count("blunders") }, { value: "clean", name: "No blunders", detail: count("clean") },
  ];
  const listed = games === null ? [] : games.map((g, i) => ({ g, i, s: scanOf(g) })).filter((x) => matches(x.s, filter));

  const [savedFor, setSavedFor] = useState(() => (memory.games === null ? "" : `${memory.site} ${memory.user}`));
  function keep(all: Listed[], next: GamePage["older"], at: number) {
    setGames(all); setOlder(() => next); setPicked(at); setSavedFor(`${site} ${user}`);
    memory = { site, user, games: all, older: next, picked: at };
    void savePlayer({ site, user, games: all });
  }
  useEffect(() => {
    if (memory.games !== null) return;
    let live = true;
    void loadPlayer().then((p) => {
      if (!live || p === null || p.games.length === 0 || memory.games !== null) return;
      const next = () => olderThan(p.site, p.user, new Set(p.games.map((g) => g.id)));
      memory = { ...p, older: next, picked: 0 };
      rememberUser({ site: p.site, user: p.user });
      setSite(p.site); setUser(p.user); setGames(p.games); setOlder(() => next); setSavedFor(`${p.site} ${p.user}`);
    });
    return () => { live = false; };
  }, []);
  const same = games !== null && savedFor === `${site} ${user}`;

  async function find(e: FormEvent) {
    e.preventDefault(); setImportError(""); setLoading(true); rememberUser({ site, user });
    const kept = same && games !== null ? games : [];
    if (!same) setGames(null);
    try {
      const page = await fetchGames(site, user);
      const fresh = new Set(page.games.map((g) => g.id)), all = [...page.games, ...kept.filter((g) => !fresh.has(g.id))];
      keep(all, kept.length ? () => olderThan(site, user, new Set(all.map((g) => g.id))) : page.older, 0);
    } catch (x) { setImportError(x instanceof Error ? x.message : "Import failed."); }
    finally { setLoading(false); }
  }
  async function findOlder() {
    if (older === null || games === null) return;
    setImportError(""); setLoadingOlder(true);
    try {
      const page = await older(), known = new Set(games.map((g) => g.id)), all = [...games, ...page.games.filter((g) => !known.has(g.id))];
      keep(all, page.older, picked);
    } catch (x) { setImportError(x instanceof Error ? x.message : "Import failed."); }
    finally { setLoadingOlder(false); }
  }
  function choose(i: number) { setPicked(i); memory = { ...memory, picked: i }; }

  return (
    <main className="st">
      <section className="stage">
        <Board fen={fen} from={mark.from} to={mark.to} flip={side === "b"} />
        <p>{game === null ? "Your game will show here" : game.title}</p>
      </section>
      <section className="panel"><ThemeButton /><div className="col">
        <div><h1>Find out where the game turned</h1><p className="lead">Free chess game analysis. Every move rated, what you should have played, and a coach who tells you off.</p></div>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "mine"} disabled={busy} onClick={() => setTab("mine")}>My games</button>
          <button role="tab" aria-selected={tab === "paste"} disabled={busy} onClick={() => setTab("paste")}>Paste a game</button>
        </div>
        {tab === "mine" ? (
          <div className="pane" role="tabpanel">
            <form className="row" onSubmit={find}>
              <div className="pick-site"><Dropdown label="Site" choices={SITES} value={site} onChange={setSite} disabled={busy} opensUp={false} /></div>
              <input className="in" aria-label="Username" placeholder="Username" value={user} disabled={busy} onChange={(e) => setUser(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              <button className="btn" disabled={loading || busy}>{same ? "Refresh" : "Show games"}</button>
            </form>
            {games !== null && games.length > 0 && <div className="row sift"><div className="pick-filter"><Dropdown label="Filter games" choices={filters} value={filter} onChange={setFilter} disabled={busy} opensUp={false} /></div><span aria-live="polite">{scanned < games.length ? `Quick scan: ${scanned} of ${games.length}` : skipped.length > 0 ? `Scan done. ${skipped.length} could not be read.` : "Quick scan done"}</span></div>}
            <div className="games">
              {loading && !same && <div aria-label="Loading games">{[0, 1, 2].map((i) => <div key={i} className="game sk"><i /><i /></div>)}</div>}
              {importError && <p className="err" role="alert">{importError}</p>}
              {!loading && !importError && games === null && <p className="hint">Enter your username to see your last finished games.</p>}
              {games !== null && games.length === 0 && <p className="hint">No finished standard games found.</p>}
              {games !== null && games.length > 0 && listed.length === 0 && <p className="hint">{scanned < games.length ? "No match yet. The scan is still running." : "No games match this filter."}</p>}
              {listed.map(({ g, i, s }) => (
                <button key={g.id} className="game" aria-pressed={i === picked} disabled={busy} onClick={() => choose(i)}>
                  <span className={`res ${g.result}`}>{g.result}</span><b>{g.rival}{g.rivalRating ? ` (${g.rivalRating})` : ""}</b>
                  <span className="date">{new Date(g.time).toLocaleDateString()}</span><small>{g.side === "w" ? "White" : "Black"}, {g.speed}</small>
                  <span className="marks">{s !== null && <>
                    {s.played > 0 && <span className="mark great" title="Brilliant moves you played">!! {s.played} played</span>}
                    {s.missed > 0 && <span className="mark" title="Brilliant moves you missed">!! {s.missed} missed</span>}
                    {s.blunders > 0 && <span className="mark bad" title="Blunders you made">?? {s.blunders}</span>}
                  </>}</span>
                </button>
              ))}
              {same && <p className="hint">Games against bots are not in this list. Copy the PGN and use <button className="link" disabled={busy} onClick={() => setTab("paste")}>Paste a game</button>.</p>}
              {older !== null && !loading && same && <button className="btn older" disabled={loadingOlder || busy} onClick={() => { void findOlder(); }}>{loadingOlder && <i className="spin" />}Show older games</button>}
            </div>
          </div>
        ) : (
          <div className="pane" role="tabpanel">
            <textarea className="in" aria-label="Game PGN" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6 ..." spellCheck={false} />
            <div className="row"><button className="link" disabled={busy} onClick={() => setText(SAMPLE)}>Use a sample game</button>{text.trim() !== "" && game === null && <span className="err">This is not a complete game yet.</span>}</div>
          </div>
        )}
        {error && <p className="err" role="alert">{error}</p>}
        {progress !== null ? (
          <div className="working" aria-live="polite">
            <div className="row"><b>Checked {progress[0]} of {progress[1]} positions</b><button className="link" onClick={onStop}>Stop</button></div>
            <div className="prog" role="progressbar" aria-label="Analysis" aria-valuemin={0} aria-valuemax={progress[1]} aria-valuenow={progress[0]}><div style={{ transform: `scaleX(${progress[0] / progress[1]})` }} /></div>
          </div>
        ) : (
          <div className="row"><div className="pick-level"><Dropdown label="Analysis level" choices={LEVELS} value={level} onChange={onLevel} disabled={false} opensUp /></div><button className="btn p" disabled={game === null} onClick={() => onRun(pgn, side)}>Analyse game</button></div>
        )}
        {!busy && <div className="next">
          {dueCount > 0 && <button onClick={onLearn}><b>Learn now</b><span>{dueCount} of your mistakes {dueCount === 1 ? "is" : "are"} ready to practise</span></button>}
          <button onClick={onPlay}><b>Play Stockfish</b><span>Start a new game against the engine</span></button>
        </div>}
        <nav className="links" aria-label="More"><a href="/ideas">Ideas</a><a href="/analyse-chess-com-games">Chess.com games</a><a href="/pgn-analyser">PGN analyser</a><a href="/brilliant-move">Brilliant moves</a><a href="/englund-gambit">Englund Gambit</a></nav>
      </div></section>
    </main>
  );
}
