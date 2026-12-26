import { useState } from "react";
import { fetchGames, type Listed, type Site } from "./import";

// Kept outside the component so the list survives going back from a review.
let last: { site: Site; user: string; games: Listed[] | null } = { site: "chesscom", user: "", games: null };

export default function Import({ onPick, busy }: { onPick: (g: Listed) => void; busy: boolean }) {
  const [site, setSite] = useState(last.site);
  const [user, setUser] = useState(last.user);
  const [games, setGames] = useState(last.games);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load(e: React.FormEvent) {
    e.preventDefault(); setError(""); setLoading(true); setGames(null);
    try { const g = await fetchGames(site, user); setGames(g); last = { site, user, games: g }; }
    catch (x) { setError(x instanceof Error ? x.message : "Import failed."); }
    finally { setLoading(false); }
  }
  return (
    <form onSubmit={load} className="stack">
      <h2>Import my games</h2>
      <div className="two">
        <button type="button" aria-pressed={site === "chesscom"} onClick={() => setSite("chesscom")}>Chess.com</button>
        <button type="button" aria-pressed={site === "lichess"} onClick={() => setSite("lichess")}>Lichess</button>
      </div>
      <label htmlFor="user">Username</label>
      <input id="user" value={user} onChange={(e) => setUser(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button className="main" disabled={loading || busy}>{loading ? "Loading" : "Show finished games"}</button>
      {error && <p className="err" role="alert">{error}</p>}
      {games && !games.length && <p>No finished standard games found.</p>}
      {games?.map((g) => (
        <button type="button" key={g.id} className="opt" disabled={busy} onClick={() => onPick(g)}>
          <b>{g.result} vs {g.rival}{g.rivalRating ? ` (${g.rivalRating})` : ""}</b><span>{g.speed}</span>
          <small>{g.side === "w" ? "White" : "Black"}, {new Date(g.time).toLocaleDateString()}</small>
        </button>
      ))}
    </form>
  );
}
