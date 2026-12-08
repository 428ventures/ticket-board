import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { emptyColumnProblem, fillEmptyStatuses } from "./lib/empty";
import type { BoardData, BoardSettings } from "../../src/domain/board";
import { renderBoard } from "../../scripts/serve-board";
import { commits } from "./lib/commits";
import { withTree } from "./lib/worktree";
import { filesAt, git, snapshot } from "./lib/repository";
import { readPage } from "./lib/text";
import { countProblem, groupingProblem, emptyWordsProblem, missingTicket, nameProblem } from "./lib/page";
import { foundProblem, handPaths, handProblem, predictionProblem, secondHistory } from "./lib/history";
import { note, noteProblem } from "./lib/note";
import { result } from "./lib/result";

export async function inspectBoard(repo: string, base: string, head: string, options = { emptyColumn: false }) {
  const tree = snapshot(repo, head);
  const data: BoardData = JSON.parse(tree.read("src/seed/tickets.json"));
  const settings: BoardSettings = JSON.parse(tree.read("config/board.settings.json"));
  const page = await withTree({ repo }, head, async dir => {
    const first = await renderBoard(dir, "check");
    const text = readPage(first.html).text;
    let emptyProblem = "";
    if (options.emptyColumn && first.status === 200) {
      const filled = fillEmptyStatuses(data);
      if (filled.tickets.length > data.tickets.length) {
        const failed = "Your board stopped when the empty column got tickets. Ask your assistant to make the board work when every column has tickets.";
        try {
          await writeFile(join(dir, "src/seed/tickets.json"), JSON.stringify(filled));
          const second = await renderBoard(dir, "check");
          emptyProblem = second.status === 200 ? emptyColumnProblem(text, readPage(second.html).text) : failed;
        } catch {
          emptyProblem = failed;
        }
      }
    }
    return { ...first, text, emptyProblem };
  }, "copy").catch(() => ({ status: 0, html: "", text: "", emptyProblem: "" }));
  return {
    tree, data, settings, repo, history: commits(repo, base, head),
    starts: page.status === 200 ? "" : "Run npm run smoke and fix the first error it prints.",
    html: page.html, text: page.text, emptyProblem: page.emptyProblem,
  };
}
type Board = Awaited<ReturnType<typeof inspectBoard>>;

export function checkFirstBoard({ tree, starts, history, data, settings, text, emptyProblem }: Board) {
  return [
    result("P1.1-V1", starts),
    result("P1.1-V2", nameProblem(settings.name, text)),
    result("P1.1-V3", missingTicket(data.tickets, text)),
    result("P1.1-V4", groupingProblem(data.tickets, text)),
    result("P1.1-V5", noteProblem(note(tree.read("course/p1/p1.1.md")))),
    result("P1.1-V6", predictionProblem(history)),
    result("P1.1-V7", starts || emptyProblem),
  ];
}
export function checkCounts({ tree, starts, history, data, text, repo }: Board) {
  const values = note(tree.read("course/p1/p1.2.md"));
  const second = secondHistory(history);
  const count = countProblem(data.tickets, text);
  const prediction = second.built.at(-1);
  const predictionFiles = prediction ? filesAt(repo, prediction.sha) : new Set<string>();
  const hand = second.hand;
  const paths = hand ? handPaths(hand) : [];
  const diff = hand && paths.length ? git(repo, "diff", "--no-color", "--no-ext-diff", "-U0", hand.sha + "^1", hand.sha, "--", ...paths) : "";
  return [
    result("P1.2-V1", starts),
    result("P1.2-V2", count),
    result("P1.2-V3", foundProblem(second, values["What happened"], tree.files, count, predictionFiles)),
    result("P1.2-V4", handProblem(second)),
    result("P1.2-V5", emptyWordsProblem(diff, text)),
    result("P1.2-V6", noteProblem(values)),
  ];
}
