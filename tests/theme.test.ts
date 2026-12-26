import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

const parse = (c: string): number[] => { const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x) : c.slice(1).match(/../g) ?? []; return h.map((x) => parseInt(x, 16) / 255); };
const light = (c: string): number => { const [r, g, b] = parse(c).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

it("keeps text readable in both themes", () => {
  const css = readFileSync("src/styles.css", "utf8");
  const colours = new Map([...css.matchAll(/--(\w+):light-dark\((#\w+),(#\w+)\)/g)].map((m) => [m[1], [m[2], m[3]]]));
  const pairs = [["ink", "bg"], ["mut", "bg"], ["acc", "bg"], ["on", "acc"], ["ink", "btn"], ["ink", "fill"], ["ink", "sel"], ["goodink", "good"], ["goodink", "bg"], ["mut", "fill"]];
  for (const [text, back] of pairs) for (const theme of [0, 1]) {
    const ratio = contrast(colours.get(text)?.[theme] ?? "", colours.get(back)?.[theme] ?? "");
    expect(ratio >= 4.5 ? "readable" : `${text} on ${back}, theme ${theme}: ${ratio.toFixed(2)}`).toBe("readable");
  }
});
it("starts with the saved theme, switches it and remembers it", () => {
  const saved = new Map([["theme", "dark"]]), dataset: Record<string, string> = {}, clicks: ((e: unknown) => void)[] = [];
  class Element { constructor(private on: boolean) {} closest() { return this.on ? this : null; } }
  vi.stubGlobal("Element", Element);
  vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("document", { documentElement: { dataset }, addEventListener: (_: string, f: (e: unknown) => void) => clicks.push(f) });
  new Function(readFileSync("public/theme.js", "utf8"))();
  expect(dataset["theme"]).toBe("dark");
  clicks[0]({ target: new Element(false) }); expect(dataset["theme"]).toBe("dark");
  clicks[0]({ target: new Element(true) }); expect([dataset["theme"], saved.get("theme")]).toEqual(["light", "light"]);
  vi.unstubAllGlobals();
});
