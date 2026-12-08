import { parseArgs } from "node:util";
import { git } from "../../course/checks/lib/repository";
import { manual, message, noteLink } from "./hand-in-lines";

function handIn() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { "by-hand": { type: "boolean" } } });
  const page = positionals[0]?.toLowerCase();
  if (positionals.length !== 1 || !["p1.1", "p1.2", "p1.3", "p2.1", "p2.2", "p2.3"].includes(page))
    throw new Error("Choose p1.1, p1.2, p1.3, p2.1, p2.2 or p2.3.");
  if (page === "p1.3" || page === "p2.1" || page === "p2.2" || page === "p2.3") return console.log(manual);

  const repo = git(".", "rev-parse", "--show-toplevel").trim();
  if (!git(repo, "status", "--porcelain").trim()) return console.log("Nothing to commit.");
  try {
    for (const field of ["user.name", "user.email"]) {
      if (!git(repo, "config", "--get", field).trim()) throw new Error();
    }
  } catch {
    throw new Error('Set your Git identity with git config user.name "Your name" and git config user.email "you@example.com".');
  }
  git(repo, "add", "-A");
  if (!git(repo, "diff", "--cached", "--name-only").trim()) return console.log("Nothing to commit.");
  git(repo, "commit", "-m", message(page, !!values["by-hand"]));
  console.log("Would run: git push origin main");
  let remote = "";
  try { remote = git(repo, "remote", "get-url", "origin").trim(); } catch { /* Local copy. */ }
  console.log(noteLink(remote, git(repo, "rev-parse", "HEAD").trim(), git(repo, "rev-parse", "--short", "HEAD").trim(), page));
}
try { handIn(); } catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
