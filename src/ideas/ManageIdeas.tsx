import { useEffect, useState } from "react";
import Dropdown, { type Choice } from "../Dropdown";
import ThemeButton from "../ThemeButton";
import { getManaged, manage, STATUS_NAME, type ManagedIdea, type Status } from "./api";

const STATUSES: Choice<Status>[] = [
  { value: "open", name: STATUS_NAME.open, detail: "People can vote" }, { value: "next", name: STATUS_NAME.next, detail: "Planned" },
  { value: "building", name: STATUS_NAME.building, detail: "In progress" }, { value: "done", name: STATUS_NAME.done, detail: "Live in the app" },
];

/** The key arrives after the # of the link, so it is never sent in an address. */
function readKey(): string {
  const given = new URLSearchParams(location.hash.slice(1)).get("key");
  if (given !== null) { localStorage.setItem("admin-key", given); history.replaceState(null, "", location.pathname); }
  return localStorage.getItem("admin-key") ?? "";
}

export default function ManageIdeas() {
  const [key] = useState(readKey);
  const [ideas, setIdeas] = useState<ManagedIdea[] | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong.");
  const load = () => getManaged(key).then(setIdeas, fail);
  useEffect(() => { void load(); }, []);
  async function act(id: string, action: Status | "approve" | "delete") {
    setError(""); setAsking(null);
    try { await manage(key, id, action); await load(); } catch (e) { fail(e); }
  }
  return (
    <div className="ideas">
      <header><a className="brand" href="/">Chess Coach</a><a href="/ideas">Ideas</a><a href="/admin" aria-current="page">Manage</a><ThemeButton /></header>
      <main className="manage">
        <h1>Manage ideas</h1>
        {error && <p className="err" role="alert">{error}</p>}
        {ideas === null && !error && <div aria-label="Loading ideas">{[0, 1, 2].map((i) => <div key={i} className="idea wait"><i /><div><i /><i /></div></div>)}</div>}
        {ideas !== null && ideas.map((i) => (
          <article key={i.id} className="idea">
            <b className="count">{i.votes}</b>
            <div><h2>{i.title}</h2><p className="mut">{i.text}</p><p className="mut">From: {i.role}{i.approved ? "" : ". Waiting for your approval."}</p></div>
            <div className="acts">
              {i.approved ? <Dropdown label="Status" choices={STATUSES} value={i.status} onChange={(s) => { void act(i.id, s); }} disabled={false} opensUp={false} /> : <button className="btn p" onClick={() => { void act(i.id, "approve"); }}>Approve</button>}
              {asking === i.id ? <><button className="btn" onClick={() => setAsking(null)}>Keep</button><button className="btn danger" onClick={() => { void act(i.id, "delete"); }}>Delete</button></> : <button className="btn" onClick={() => setAsking(i.id)}>Delete</button>}
            </div>
          </article>
        ))}
      </main>
    </div>
  );
}
