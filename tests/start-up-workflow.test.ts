import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("commits as Board start-up with the repository owner's noreply email from the step environment", () => {
  const workflow = readFileSync(".github/workflows/start-up.yml", "utf8");
  const step = workflow.split(/^      - /m).find(block => /^ +git commit /m.test(block));
  expect(step).toBeDefined();
  const [settings, script] = step!.split(/^        run: \|$/m);
  expect(script).toContain('git config user.name "Board start-up"');
  const variable = script.match(/git config user\.email "\$(\w+)"/)?.[1];
  expect(variable).toBeDefined();
  const address = "${{ github.repository_owner_id }}+${{ github.repository_owner }}@users.noreply.github.com";
  const env = settings.split(/^        env:$/m)[1];
  expect(env.split("\n")).toContain(`          ${variable}: ${address}`);
  expect(script).not.toContain("${{");
  expect(workflow).not.toContain("board-startup@example.com");
});
