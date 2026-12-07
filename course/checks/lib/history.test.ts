import { expect, it } from "vitest";
import type { Commit } from "./history";

const commit = (sha: string, extra: Partial<Commit> = {}): Commit =>
  ({ sha, message: "", paths: [], p11Prediction: false, p12Prediction: false, ...extra });
const prediction = commit("a", { p11Prediction: true, p12Prediction: true });
const code = commit("b", { paths: ["app/page.tsx"] });
const hand = commit("c", { message: "Hand in P1.2 (by hand)", paths: ["app/page.tsx", "course/p1/p1.2.md", "course/time-log.md"] });

it("requires the first prediction to precede the first code change", async () => {
  const { predictionProblem } = await import("./history");
  expect(predictionProblem([prediction, code])).toBe("");
  expect(predictionProblem([{ ...prediction, paths: code.paths }])).toMatch(/same commit/i);
  expect(predictionProblem([code, prediction])).toBeTruthy();
  expect(predictionProblem([prediction, commit("b", { paths: ["src/seed/tickets.json"] })])).toMatch(/no code change yet/i);
});

it("selects code paths only", async () => {
  const { isCode } = await import("./history");
  expect(["app/page.tsx", "src/domain/board.ts", "tests/board.test.ts", "package.json"].every(isCode)).toBe(true);
  expect(["src/seed/tickets.json", "config/name.json", "package-lock.json", "course/p1/p1.1.md"].some(isCode)).toBe(false);
});

it("uses the last by-hand change after the second prediction and ignores only note files", async () => {
  const { secondHistory, handProblem } = await import("./history");
  expect(secondHistory([hand, prediction, code]).hand).toBeUndefined();
  const later = { ...hand, sha: "d", paths: ["app/page.tsx", "app/board.css"] };
  expect(secondHistory([prediction, hand, later]).hand).toEqual(later);
  expect(handProblem(secondHistory([hand]))).toMatch(/hand in your prediction first/i);
  expect(handProblem(secondHistory([prediction, hand]))).toBe("");
  expect(handProblem(secondHistory([prediction, later]))).toBeTruthy();
});

it("requires a named code file at head changed after prediction outside the hand commit", async () => {
  const { secondHistory, foundProblem } = await import("./history");
  const fields = "I found `src/old.ts` then `app/page.tsx`.";
  const files = new Set(code.paths);
  expect(foundProblem(secondHistory([prediction, code, hand]), fields, files)).toBe("");
  expect(foundProblem(secondHistory([code, prediction, hand]), fields, files)).toBeTruthy();
  expect(foundProblem(secondHistory([prediction, code]), fields, new Set())).toBeTruthy();
  expect(foundProblem(secondHistory([prediction, code]), "app/page.tsx", files)).toBeTruthy();
  expect(foundProblem(secondHistory([code]), fields, files)).toMatch(/hand in your prediction first/i);
});
