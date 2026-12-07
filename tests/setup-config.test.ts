import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import config from "../vitest.config";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("desk setup", () => {
  it("lets PORT choose the dev port; Next uses 3000 when PORT is unset", () => {
    expect(pkg.scripts.dev).toMatch(/next\.mjs dev$/);
    expect(pkg.scripts.dev).not.toMatch(/-p\b|--port/);
  });

  it("gives slow first-run tests 30 seconds", () => {
    expect(config.test?.testTimeout).toBe(30000);
  });
});
