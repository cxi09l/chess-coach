import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { expect, it } from "vitest";
import { GAMBITS, numbered, playLink } from "../src/gambits";

it("opens a gambit from a link", () => {
  expect(playLink("#play")).toEqual({ gambit: null });
  expect(playLink("#play=vienna-gambit")?.gambit?.name).toBe("Vienna Gambit");
  expect(playLink("#play=unknown")).toEqual({ gambit: null });
  expect(playLink("")).toBeNull();
});
it("writes the moves with numbers", () => {
  expect(GAMBITS.find((g) => g.id === "stafford-gambit")?.text).toBe("1. e4 e5 2. Nf3 Nf6 3. Nxe5 Nc6");
  expect(numbered([])).toBe("");
});
it("has a page for every gambit, with a button that starts it", () => {
  execSync("node scripts/build-pages.mjs");
  const map = readFileSync("public/sitemap.xml", "utf8");
  for (const g of GAMBITS) {
    expect(readFileSync(`public/${g.id}.html`, "utf8")).toContain(`href="/#play=${g.id}"`);
    expect(map).toContain(`/${g.id}</loc>`);
  }
});
it("only claims checkmate where it is checkmate", () => {
  for (const line of ["e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5 Nxe4 Bxd8 Bxf2+ Ke2 Bg4", "e4 e5 f4 Bc5 fxe5 Qh4 Ke2 Qxe4", "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4 Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1"]) {
    const g = new Chess();
    line.split(" ").forEach((m) => g.move(m));
    expect(g.isCheckmate()).toBe(true);
  }
});
