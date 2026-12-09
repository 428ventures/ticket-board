import { parseArgs } from "node:util";
import { changes, git, revision } from "../../course/checks/lib/repository";
import { uncommittedWarning } from "../../course/checks/lib/uncommitted";
import { lines } from "../../course/checks/lib/labels";
import { boardOptions, select, trainings } from "../../course/checks/registry";
import { checkWhenItBreaks } from "../../course/checks/p2-3";
import { checkStatusWords } from "../../course/checks/p2-2";
import { checkTicketPages } from "../../course/checks/p2-1";
import { checkOnline } from "../../course/checks/p1-3";
import { checkCopy } from "../../course/checks/p1-0";
import { checkCounts, checkFirstBoard, inspectBoard } from "../../course/checks/p1-board";

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true, options: { changed: { type: "boolean" }, base: { type: "string" } },
  });
  const requested = positionals[0]?.toLowerCase();
  if (!requested && !values.changed) return console.log("Known Trainings: " + trainings.join(", ") + ".");
  if (positionals.length > 1 || (requested && (!trainings.includes(requested) || values.changed)))
    throw new Error("Choose one Training or use --changed.");

  const repo = git(".", "rev-parse", "--show-toplevel").trim();
  const warning = uncommittedWarning(git(repo, "status", "--porcelain"));
  if (warning) console.log(warning + "\n");
  const report = (rows: Awaited<ReturnType<typeof checkCopy>>) => {
    for (const text of lines(rows)) console.log(text);
    if (rows.some(row => !row.pass)) process.exitCode = 1;
  };
  if (requested === "p1.0") return report(await checkCopy(repo));

  const head = revision(repo, "HEAD");
  // A new main branch has an all-zero previous commit in its push event.
  const root = () => git(repo, "rev-list", "--first-parent", "--max-parents=0", head).trim();
  const base = values.base && !/^0+$/.test(values.base) ? revision(repo, values.base)
    : root();
  const selected = requested ? [requested] : select(changes(repo, base, head).map(c => c.path));
  const boardPages = selected.filter(page => page === "p1.1" || page === "p1.2");
  if (boardPages.length) {
    const board = await inspectBoard(repo, base, head, boardOptions(boardPages));
    for (const page of boardPages) report(page === "p1.1" ? checkFirstBoard(board) : checkCounts(board));
  }
  if (selected.includes("p1.3")) {
    // The final note can arrive several pushes after the prediction.
    report(await checkOnline(repo, values.changed ? root() : base, head));
  }
  if (selected.includes("p2.1")) report(await checkTicketPages(repo, head));
  if (selected.includes("p2.3")) report(await checkWhenItBreaks(repo, head));
  if (selected.includes("p2.2")) report(await checkStatusWords(repo, head));
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
