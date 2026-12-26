import { useEffect, useState, type FormEvent } from "react";
import { getIdeas, sendIdea, sendVote, STATUS_NAME, type Idea } from "./api";
import ThemeButton from "../ThemeButton";
import BotCheck from "./BotCheck";

type Role = "player" | "developer";
type Sort = "votes" | "newest";
const ROLES: { value: Role; name: string }[] = [{ value: "player", name: "Player" }, { value: "developer", name: "Developer" }];
const messageOf = (e: unknown): string => (e instanceof Error ? e.message : "Something went wrong. Try again.");

function IdeaForm() {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [role, setRole] = useState<Role>("player");
  const [token, setToken] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault(); setSending(true); setError("");
    try { await sendIdea({ title, text, role, token }); setSent(true); setTitle(""); setText(""); }
    catch (x) { setError(messageOf(x)); setRound(round + 1); }
    finally { setSending(false); setToken(""); }
  }
  if (sent) return <><div className="ok" role="status"><b>Thank you.</b> Your idea shows here after a quick check.</div><button className="btn" onClick={() => setSent(false)}>Post another idea</button></>;
  return (
    <form onSubmit={submit}>
      <label>Your idea<input className="in" value={title} minLength={5} maxLength={80} required placeholder="One short sentence" onChange={(e) => setTitle(e.target.value)} /></label>
      <label>How would it help you?<textarea className="in" rows={4} value={text} maxLength={600} onChange={(e) => setText(e.target.value)} /></label>
      <div role="group" aria-label="I am a"><div className="label">I am a</div><div className="seg">{ROLES.map((r) => <button type="button" key={r.value} aria-pressed={role === r.value} onClick={() => setRole(r.value)}>{r.name}</button>)}</div></div>
      <BotCheck key={round} onToken={setToken} onError={setError} />
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn p" disabled={sending || token === "" || title.trim().length < 5}>{sending && <i className="spin" />}Post idea</button>
      <p className="mut">No account needed.</p>
    </form>
  );
}

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<Sort>("votes");
  const load = () => { setError(""); getIdeas().then(setIdeas, (e: unknown) => setError(messageOf(e))); };
  useEffect(load, []);

  const patch = (id: string, change: Partial<Idea>) => setIdeas((all) => (all === null ? null : all.map((i) => (i.id === id ? { ...i, ...change } : i))));
  async function vote(i: Idea) {
    patch(i.id, { mine: !i.mine, votes: i.votes + (i.mine ? -1 : 1) }); setError("");
    try { patch(i.id, await sendVote(i.id, !i.mine)); } catch (e) { patch(i.id, { mine: i.mine, votes: i.votes }); setError(messageOf(e)); }
  }
  const order = (a: Idea, b: Idea) => Number(a.status === "done") - Number(b.status === "done") || (sort === "votes" && b.votes - a.votes) || b.createdAt - a.createdAt;

  return (
    <div className="ideas">
      <header><a className="brand" href="/">Chess Coach</a><a href="/">Review</a><a href="/#play">Play</a><a href="/ideas" aria-current="page">Ideas</a><ThemeButton /></header>
      <div className="cols">
        <main>
          <div className="heading"><div><h1>Help decide what we build next</h1><p className="mut">Vote for the ideas you want, or post your own.</p></div>
            <div className="seg"><button aria-pressed={sort === "votes"} onClick={() => setSort("votes")}>Most votes</button><button aria-pressed={sort === "newest"} onClick={() => setSort("newest")}>Newest</button></div></div>
          {error && <p className="err" role="alert">{error} {ideas === null && <button className="inline" onClick={load}>Try again</button>}</p>}
          {ideas === null && !error && <div aria-label="Loading ideas">{[0, 1, 2, 3].map((i) => <div key={i} className="idea wait"><i /><div><i /><i /></div></div>)}</div>}
          {ideas !== null && ideas.length === 0 && <p className="mut">No ideas yet. Post the first one.</p>}
          {ideas !== null && [...ideas].sort(order).map((i) => (
            <article key={i.id} className="idea">
              <button className="vote" aria-pressed={i.mine} disabled={i.status === "done"} aria-label={`Vote for ${i.title}, ${i.votes} votes`} onClick={() => { void vote(i); }}>{i.votes}</button>
              <div><h2>{i.title}</h2><p className="mut">{i.text}</p></div>
              <span className={`status ${i.status}`}>{STATUS_NAME[i.status]}</span>
            </article>
          ))}
        </main>
        <aside><h2>Post an idea</h2><IdeaForm /></aside>
      </div>
    </div>
  );
}
