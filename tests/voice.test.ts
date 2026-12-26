import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { comment, INTRO, shout, tryComment } from "../src/coach";
import type { Rating, Reviewed, Verdict } from "../src/analyse";
import { RATINGS } from "../src/badges";
import { moveClips, script } from "../src/voice";

const recorded = (text: string): string[] => {
  const clips = script(text);
  if (clips === null) throw new Error(`Not recorded: ${text}`);
  clips.forEach((c) => { if (!existsSync(`public/voice/${c}.mp3`)) throw new Error(`No file for ${c}`); });
  return clips;
};
const SANS = ["e4", "exd5", "Nf3", "Nxe5+", "Rgh5", "R1xa3", "Qh8#", "O-O", "O-O-O+", "e8=Q+", "bxa1=N", "Bxc4", "bxc4", "Kf7"];
const MOVE: Reviewed = { ply: 1, label: "1. a3", san: "a3", from: "a2", to: "a3", color: "w", fen: "", cp: 0, mate: null, loss: 12, rating: "mistake", best: "Nxe5", bestLine: [], replyLine: ["Rxa8"], hung: null, missedCapture: null, before: "", options: [], reply: [], sacrificed: null, nth: 0 };

it("reads moves aloud", () => {
  expect(moveClips("Nxe5+")).toEqual(["knight-takes-e5", "check"]);
  expect(moveClips("Bxc4")).toEqual(["bishop-takes-c4"]);
  expect(moveClips("bxc4")).toEqual(["pawn-b-takes-c4"]);
  expect(moveClips("e8=Q#")).toEqual(["square-e8", "to-queen", "mate"]);
});
it("has a clip for every comment on a game", () => {
  for (const rating of RATINGS as Rating[]) for (let nth = 0; nth < 12; nth++) for (const san of SANS) for (const hung of [null, "rook", "pawn", "queen", "bishop", "knight"]) for (const missedCapture of [null, "queen"]) for (const loss of [0, 7, 30])
    recorded(comment({ ...MOVE, rating, nth, loss, best: san, replyLine: [san], hung, missedCapture }));
});
it("says a new line each time, and jokes about the piece that is really lost", () => {
  const nine = Array.from({ length: 9 }, (_, nth) => comment({ ...MOVE, loss: 0, rating: "blunder", nth }));
  expect(new Set(nine).size).toBe(9);
  expect(comment({ ...MOVE, rating: "blunder", hung: "queen" })).toContain("queen");
  expect(comment({ ...MOVE, san: "Qh7#", rating: "best" })).toContain("CHECKMATE");
});
it("has a clip for every comment on a tried move", () => {
  const base: Verdict = { cp: 0, mate: null, loss: 0, rating: "best", best: "e4", reply: "e5", sacrificed: null };
  for (const best of SANS) for (const reply of SANS) for (const [rating, loss] of [["best", 0], ["good", 3], ["inaccuracy", 7], ["blunder", 40]] as const) recorded(tryComment({ ...base, best, reply, rating, loss }, "YOU HAVE"));
  for (const who of ["YOU HAVE", "WHITE HAS", "BLACK HAS"]) for (const piece of ["rook", "queen", "bishop", "knight", null]) recorded(shout(who, piece));
  expect(recorded(INTRO)).toEqual(["intro"]);
  recorded(tryComment({ ...base, mate: 0 }, "YOU HAVE")); recorded(tryComment({ ...base, reply: null }, "YOU HAVE"));
});
it("has a clip for every square and piece", () => {
  for (const f of "abcdefgh") for (const r of "12345678") for (const p of ["", "N", "B", "R", "Q", "K", "Nx", "Bx", "Rx", "Qx", "Kx"]) recorded(`Try ${p}${f}${r}.`);
});
it("leaves unknown text to the browser voice", () => expect(script("Hello there.")).toBeNull());
