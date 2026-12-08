import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { git } from "../../course/checks/lib/repository";
import { applySteps, readRecipe } from "./update-recipe";

function update(page: string) {
  if (process.argv.length !== 3 || !/^p\d+\.\d+$/.test(page)) throw new Error("Choose one page, like p2.3.");
  const repo = git(".", "rev-parse", "--show-toplevel").trim();
  const seed = "src/seed/tickets.json";
  const record = `course/updates/${page}.json`;
  const seedPath = join(repo, seed);
  const recordPath = join(repo, record);
  if (git(repo, "status", "--porcelain").trim()) throw new Error("Save and send your work first (git status shows what is not saved).");
  if (existsSync(recordPath)) throw new Error("This update is already in.");
  const address = process.env.COURSE_UPDATES_URL ?? readFileSync(join(repo, "course/updates-source.txt"), "utf8").trim();
  if (address === "not-set-yet") throw new Error("The course's update address is not set yet. Ask your coach.");
  try { git(repo, "fetch", "--quiet", "--", address, "course-updates"); }
  catch { throw new Error("Could not fetch the course update."); }
  let raw: string;
  try { raw = git(repo, "show", `FETCH_HEAD:updates/${page}.json`); }
  catch { throw new Error(`There is no update for ${page}.`); }
  const recipe = readRecipe(raw, page);
  const before = readFileSync(seedPath, "utf8");
  const { text, faultLine } = applySteps(before, recipe.steps);
  const name = "Support lead";
  const email = "support-lead@example.com";
  mkdirSync(dirname(recordPath), { recursive: true });
  writeFileSync(recordPath, JSON.stringify({ ...recipe, faultLine }, null, 2) + "\n", { flag: "wx" });
  try {
    writeFileSync(seedPath, text);
    git(repo, "add", "--", seed, record);
    execFileSync("git", ["-c", "commit.gpgsign=false", "commit", "--only", "-qm", recipe.message, "--", seed, record], {
      cwd: repo, stdio: "pipe", env: { ...process.env, GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email,
        GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email },
    });
  } catch {
    writeFileSync(seedPath, before);
    unlinkSync(recordPath);
    git(repo, "reset", "-q", "HEAD", "--", seed, record);
    throw new Error("Could not save the update commit.");
  }
  console.log("The update is in, in its own commit. Start your board with npm run dev and look.");
}

try { update(process.argv[2]); } catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
