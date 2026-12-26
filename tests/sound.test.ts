import { afterEach, beforeEach, expect, it, vi } from "vitest";

const session = { type: "auto" };
let taps: (() => void)[] = [], resumes = 0, allowed = false;
class FakeContext {
  state = "suspended"; currentTime = 0; destination = {};
  resume() { resumes++; if (!allowed) return new Promise(() => {}); this.state = "running"; return Promise.resolve(); }
  decodeAudioData() { return Promise.resolve({ duration: 0.01 }); }
  createBufferSource() { const n = { buffer: null, onended: (): void => {}, connect() {}, start() { setTimeout(() => n.onended(), 5); }, stop() {} }; return n; }
}
beforeEach(() => {
  vi.resetModules(); taps = []; resumes = 0; allowed = false; session.type = "auto";
  vi.stubGlobal("window", {}); vi.stubGlobal("navigator", { audioSession: session }); vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("document", { addEventListener: (_: string, f: () => void) => taps.push(f), removeEventListener: () => { taps.pop(); } });
});
afterEach(() => vi.unstubAllGlobals());

it("never waits forever when the phone still needs a tap", async () => {
  const fetched = vi.fn(); vi.stubGlobal("fetch", fetched);
  const sound = await import("../src/sound");
  sound.speak("Best move.");
  expect(await sound.quiet()).toBeNull();
  expect(fetched).not.toHaveBeenCalled();
});
it("wakes the sound on a tap, plays over the silent switch, and then speaks", async () => {
  const urls: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => { urls.push(u); return new Response("x"); });
  const sound = await import("../src/sound"), stop = sound.unlockOnTap();
  allowed = true; taps[0]();
  expect(session.type).toBe("playback");
  expect(resumes).toBe(1);
  sound.speak("Best move.");
  await sound.quiet();
  expect(urls).toEqual(["/voice/best-move.mp3"]);
  stop(); expect(taps).toHaveLength(0);
});
