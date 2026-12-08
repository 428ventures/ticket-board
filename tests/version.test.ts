import { expect, it, vi } from "vitest";
import { version } from "../src/server/version";

const sha = "abcd".repeat(10);
it("prefers the host commit without invoking git", () => {
  const readGit = vi.fn(() => "a".repeat(40));
  expect(version({ VERCEL_GIT_COMMIT_SHA: sha }, readGit)).toBe(sha);
  expect(readGit).not.toHaveBeenCalled();
});
it("reads the full commit from git", () => {
  expect(version({}, () => sha + "\n")).toBe(sha);
});
it("returns unknown when no commit is available", () => {
  expect(version({}, () => "")).toBe("unknown");
});
it("returns unknown when git throws", () => {
  expect(version({}, () => { throw new Error("git unavailable"); })).toBe("unknown");
});
