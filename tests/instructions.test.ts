import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("gives both assistants the same rules and names all approved packages", () => {
  const read = (file: string) => readFileSync(file, "utf8");
  const rules = read("AGENTS.md");
  expect(rules).toBe(read("CLAUDE.md"));
  const pkg = JSON.parse(read("package.json"));
  for (const name of [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies), "@electric-sql/pglite"]) {
    expect(rules).toContain("`" + name + "`");
  }
});
