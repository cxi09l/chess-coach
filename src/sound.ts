import { speakable } from "./coach";
let ac: AudioContext | null = null;
function tone(hz: number, at: number, len: number) {
  const t = ac!.currentTime + at, o = ac!.createOscillator(), g = ac!.createGain();
  o.type = "triangle"; o.frequency.value = hz;
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac!.destination); o.start(t); o.stop(t + len);
}
/** Call from a tap or key press, or browsers will block it. */
export async function moveSound(san: string) {
  try {
    ac ??= new AudioContext();
    if (ac.state !== "running") await ac.resume();
    tone(720, 0, 0.16);
    if (san.includes("x")) tone(1100, 0.07, 0.2);
    if (san[0] === "O") tone(720, 0.14, 0.16);
    if (/[+#]/.test(san)) tone(1320, 0.12, 0.35);
  } catch { /* sound is optional */ }
}
/** Placeholder voice. See CLAUDE.md for the plan to swap in a neural voice. */
export function speak(text: string, excited: boolean = false) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(speakable(text));
  const v = speechSynthesis.getVoices().filter((x) => x.lang.startsWith("en"));
  u.voice = v.find((x) => /natural|premium|enhanced|neural/i.test(x.name)) ?? v.find((x) => /google/i.test(x.name)) ?? null;
  u.lang = "en-US"; u.rate = excited ? 0.95 : 1.1; u.pitch = excited ? 1.35 : 1;
  speechSynthesis.speak(u);
}
export const hush = () => "speechSynthesis" in window && speechSynthesis.cancel();
