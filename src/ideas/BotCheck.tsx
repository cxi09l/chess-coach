import { useEffect, useRef } from "react";

interface Turnstile { render: (box: HTMLElement, options: { sitekey: string; callback: (token: string) => void; "expired-callback": () => void; "error-callback": () => void }) => string; remove: (id: string) => void }
declare global { interface Window { turnstile?: Turnstile } }

const SITE_KEY = "0x4AAAAAAHCNurIxV9ry80S1", SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | null = null;

function loadScript(): Promise<Turnstile> {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script"), fail = () => { loading = null; reject(new Error("The bot check could not load. Turn off your ad blocker for this page, then reload.")); };
    s.src = SCRIPT; s.async = true; s.onerror = fail;
    s.onload = () => { const t = window.turnstile ?? null; if (t === null) fail(); else resolve(t); };
    document.head.append(s);
  });
  return loading;
}

export default function BotCheck({ onToken, onError }: { onToken: (token: string) => void; onError: (message: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true, stop: () => void = () => {};
    loadScript().then((t) => {
      if (!live || box.current === null) return;
      const id = t.render(box.current, { sitekey: SITE_KEY, callback: onToken, "expired-callback": () => onToken(""), "error-callback": () => { onToken(""); onError("The bot check failed. Reload the page and try again."); } });
      stop = () => t.remove(id);
    }).catch((e: unknown) => { if (live) onError(e instanceof Error ? e.message : "The bot check could not load."); });
    return () => { live = false; stop(); };
  }, []);
  return <div ref={box} className="botcheck" />;
}
