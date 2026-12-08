import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";
import { git } from "../course/checks/lib/repository";

const record = "course/updates/p2.3.json";
const seed = "src/seed/tickets.json";
const original = '{ "statuses":["old"], "tickets":[\n{"id":"T-1",\n"subject":"First",\n"status":"old"}]}\n';
const recipe = {
  page: "p2.3", message: "Use the new support system",
  steps: [{ renameStatus: { from: "old", to: "next" } }, { dropCommaAfter: { ticket: "T-1", field: "subject" } }],
};
const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "board-update-"));
  folders.push(root);
  const board = join(root, "board");
  const publisher = join(root, "publisher");
  const source = join(root, "source.git");
  function init(dir: string, branch: string) {
    mkdirSync(dir);
    git(dir, "init", "-qb", branch);
    git(dir, "config", "user.name", "Learner");
    git(dir, "config", "user.email", "learner@example.com");
    git(dir, "config", "commit.gpgsign", "false");
  }
  init(publisher, "course-updates");
  mkdirSync(join(publisher, "updates"));
  writeFileSync(join(publisher, "updates/p2.3.json"), JSON.stringify(recipe));
  git(publisher, "add", ".");
  git(publisher, "commit", "-qm", "Prepare update");
  git(root, "clone", "--bare", "-q", publisher, source);
  init(board, "main");
  mkdirSync(join(board, "src/seed"), { recursive: true });
  mkdirSync(join(board, "course"));
  writeFileSync(join(board, seed), original);
  writeFileSync(join(board, "course/updates-source.txt"), "not-set-yet\n");
  git(board, "add", ".");
  git(board, "commit", "-qm", "Start");
  function run(address: string | null = source, page = "p2.3") {
    const env = { ...process.env };
    if (address === null) delete env.COURSE_UPDATES_URL;
    else env.COURSE_UPDATES_URL = address;
    return spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), resolve("scripts/course/update.ts"), page],
      { cwd: board, env, encoding: "utf8" });
  }
  return { board, run, source };
}

it("saves the seed and recipe in one support lead commit with the recipe message", () => {
  const { board, run } = fixture();
  const result = run();
  expect(result.stdout.trim()).toBe("The update is in, in its own commit. Start your board with npm run dev and look.");
  expect(result.status).toBe(0);
  expect(git(board, "log", "-1", "--format=%an <%ae>%n%cn <%ce>%n%s").trim().split("\n")).toEqual([
    "Support lead <support-lead@example.com>", "Support lead <support-lead@example.com>", recipe.message,
  ]);
  expect(git(board, "diff", "--name-only", "HEAD^", "HEAD").trim().split("\n")).toEqual([record, seed]);
  expect(git(board, "status", "--porcelain")).toBe("");
  expect(readFileSync(join(board, seed), "utf8")).toBe(original.replaceAll('"old"', '"next"').replace('"First",', '"First"'));
});

it("reads the address from the course file and records the fault line", () => {
  const { board, run, source } = fixture();
  writeFileSync(join(board, "course/updates-source.txt"), source + "\n");
  git(board, "commit", "-qam", "Set update address");
  expect(run(null).status).toBe(0);
  expect(JSON.parse(readFileSync(join(board, record), "utf8"))).toEqual({ ...recipe, faultLine: 3 });
});

it.each([
  ["refuses a dirty tree", "dirty", "Save and send your work first (git status shows what is not saved)."],
  ["refuses a second update", "repeat", "This update is already in."],
  ["refuses an unset update address", "unset", "The course's update address is not set yet. Ask your coach."],
  ["reports a failed fetch in one line", "fetch", "Could not fetch the course update."],
  ["reports a missing recipe in one line", "missing", "There is no update for p2.4."],
])("%s", (_name, scenario, message) => {
  const { board, run, source } = fixture();
  if (scenario === "dirty") writeFileSync(join(board, "scratch"), "unsaved");
  if (scenario === "repeat") expect(run().status).toBe(0);
  const status = git(board, "status", "--porcelain");
  const head = git(board, "rev-parse", "HEAD");
  const failed = run(scenario === "unset" ? null : scenario === "fetch" ? source + "-missing" : source,
    scenario === "missing" ? "p2.4" : "p2.3");
  expect(failed.status).toBe(1);
  expect(failed.stderr.trim()).toBe(message);
  expect(git(board, "rev-parse", "HEAD")).toBe(head);
  expect(git(board, "status", "--porcelain")).toBe(status);
});

it("gives the exact update command in step one and keeps the new code out of the ticket", () => {
  const ticket = readFileSync("course/tickets/p2/p2-3-when-it-breaks.md", "utf8");
  const stepOne = ticket.split(/^1\. /m)[1].split(/^2\. /m)[0];
  expect(stepOne).toMatch(/^If your board is running, stop it with Ctrl\+C\./);
  expect(stepOne).toContain("`npm run get-update -- p2.3`");
  expect(ticket).not.toContain("pending_cust");
  expect(ticket.toLowerCase()).not.toMatch(/\bcomma\b/);
});

it("names the command get-update, never update, so it cannot be mistaken for npm update", () => {
  const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts;
  expect(scripts["get-update"]).toBe("node --import tsx scripts/course/update.ts");
  expect(scripts.update).toBeUndefined();
});
