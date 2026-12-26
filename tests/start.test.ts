import { expect, it } from "vitest";
import { pastedSide, preview } from "../src/Start";
import { SAMPLE } from "../src/sample";

it("previews a pasted game", () => {
  const p = preview(SAMPLE);
  expect(p?.title).toBe("smsinx vs SAEYRON, 22 moves");
  expect(p?.fens).toHaveLength(44);
});
it("shows nothing for text that is not a game", () => {
  expect(preview("hello")).toBeNull();
  expect(preview("1. e4 e5 2. Ke4")).toBeNull();
});
it("shows a pasted game from the visitor's side", () => {
  const p = preview(SAMPLE);
  expect(pastedSide(p, " saeyron ")).toBe("b");
  expect(pastedSide(p, "smsinx")).toBe("w");
  expect(pastedSide(p, "")).toBe("w");
  expect(pastedSide(preview("1. e4 e5"), "")).toBe("w");
});
