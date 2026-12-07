import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import config from "../vitest.config";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("desk setup", () => {
  it("starts dev through the exact-port launcher", () => {
    expect(pkg.scripts.dev).toBe("node scripts/dev.mjs");
  });

  it("gives slow first-run tests 30 seconds", () => {
    expect(config.test?.testTimeout).toBe(30000);
  });
});
