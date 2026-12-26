import { speakable } from "./coach";
import { playClips, script, stopClips } from "./voice";

let context: AudioContext | null = null;
const AFTER_MOVE = 0.3, START_WAIT = 1000;

/** On iPhones the silent switch mutes web sound unless the page says it plays media, like a video does. */
function audio(): AudioContext {
  if (context !== null) return context;
  const session: unknown = Reflect.get(navigator, "audioSession");
  if (typeof session === "object" && session !== null) Reflect.set(session, "type", "playback");
  return (context = new AudioContext());
}

/** Phones start sound only inside a tap, and stop it again after a call or a locked screen. */
export function unlockOnTap(): () => void {
  const wake = () => { const ac = audio(); if (ac.state !== "running") ac.resume().catch((e: unknown) => console.warn("Sound could not start.", e)); };
  const events = ["click", "touchend", "keydown"];
  events.forEach((e) => document.addEventListener(e, wake, { passive: true }));
  return () => events.forEach((e) => document.removeEventListener(e, wake));
}

/** False when the browser still waits for a tap. Its own promise can stay open forever, so there is a time limit. */
const isRunning = (ac: AudioContext): boolean => ac.state === "running";
async function ready(ac: AudioContext): Promise<boolean> {
  if (isRunning(ac)) return true;
  await Promise.race([ac.resume(), new Promise((done) => { setTimeout(done, START_WAIT); })]);
  return isRunning(ac);
}

function tone(ac: AudioContext, hz: number, at: number, len: number) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = "triangle"; o.frequency.value = hz;
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
/** Call from a tap or key press, or browsers will block it. */
export async function moveSound(san: string) {
  try {
    const ac = audio();
    if (!(await ready(ac))) return;
    tone(ac, 720, 0, 0.16);
    if (san.includes("x")) tone(ac, 1100, 0.07, 0.2);
    if (san[0] === "O") tone(ac, 720, 0.14, 0.16);
    if (/[+#]/.test(san)) tone(ac, 1320, 0.12, 0.35);
  } catch { /* sound is optional */ }
}

/** Used only when a sentence was not recorded or its clips cannot load. */
function browserVoice(text: string): Promise<null> {
  return new Promise((done) => {
    if (!("speechSynthesis" in window)) return done(null);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(speakable(text));
    const v = speechSynthesis.getVoices().filter((x) => x.lang.startsWith("en"));
    u.voice = v.find((x) => /natural|premium|enhanced|neural/i.test(x.name)) ?? v.find((x) => /google/i.test(x.name)) ?? null;
    u.lang = "en-US"; u.rate = 1.1;
    u.onend = () => done(null); u.onerror = () => done(null);
    speechSynthesis.speak(u);
  });
}

let speech: Promise<null> = Promise.resolve(null), turn = 0;
/** Resolves when the coach has finished the last thing it was asked to say. */
export const quiet = (): Promise<null> => speech;

async function say(text: string, mine: number): Promise<null> {
  const clips = script(text);
  if (clips !== null) {
    try {
      const ac = audio();
      if (!(await ready(ac))) return null;
      if (mine === turn) await playClips(ac, clips, AFTER_MOVE);
      return null;
    } catch (e) { console.warn("The recorded voice could not play.", e); }
  }
  return mine === turn ? browserVoice(text) : null;
}
export function speak(text: string) { hush(); speech = say(text, turn); }
export function hush() {
  turn++; stopClips(); speech = Promise.resolve(null);
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
