import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { playOut } from "../src/ending";
import type { Line } from "../src/engine";

const START = new Chess().fen(), always = () => true, quiet = () => {};
const script = (moves: string[], mateFrom: number) => { let at = 0; return async (): Promise<Line[]> => { const pv = moves.slice(at, at + 2); const mate = at >= mateFrom ? -1 : null; at += 2; return [{ cp: 0, mate, pv }]; }; };

it("plays on until checkmate", async () => {
  const e = await playOut(START, script(["f2f3", "e7e5", "g2g4", "d8h4"], 2), always, quiet);
  expect(e?.result).toBe("checkmate");
  expect(e?.steps.map((s) => s.san)).toEqual(["f3", "e5", "g4", "Qh4#"]);
});
it("stops when a position repeats three times", async () => {
  const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
  const e = await playOut(START, script([...shuffle, ...shuffle, ...shuffle], 99), always, quiet);
  expect(e?.result).toBe("draw");
  expect(e?.steps.length).toBe(8);
});
it("can be stopped", async () => {
  expect(await playOut(START, script(["f2f3", "e7e5"], 99), () => false, quiet)).toBeNull();
});
