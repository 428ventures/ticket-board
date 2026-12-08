import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchPage, renderBoard } from "../../scripts/serve-board";
import type { BoardData, Ticket } from "../../src/domain/board";
import { isCode } from "./lib/history";
import { filled, note, noteProblem } from "./lib/note";
import { changes, git, snapshot } from "./lib/repository";
import { result } from "./lib/result";
import { compact, readPage } from "./lib/text";
import { labelProblem } from "./lib/ticket-label";
import { chosenTicket, moveOpened, references, seedPath, ticketLinks } from "./lib/ticket-pages";
import { withTree } from "./lib/worktree";
import { notePath } from "./registry";

const path = notePath("p2.1");
const startMessage = "Run npm run smoke and fix the first error it prints.";
const codeMessage = "Name the line of code that works out how long the ticket has been open.";
const unchanged = "When the ticket's opened date changed, its page did not. Name the line that works out how long it has been open.";
const controlChanged = "The ticket pages change even when no date changes. Show how long a ticket has been open in days.";

function ticketHistory(repo: string, head: string) {
  const revisions = (...args: string[]) => git(repo, "rev-list", "--first-parent", "--reverse", ...args).trim().split("\n").filter(Boolean);
  const prediction = revisions(head, "--", path).find(sha => {
    const tree = snapshot(repo, sha);
    return filled(note(tree.read(path))["What I predicted"]);
  });
  const later = prediction ? revisions(prediction + ".." + head) : [];
  const code = later.map(sha => ({ sha, paths: changes(repo, sha + "^1", sha).map(c => c.path) }))
    .filter(c => c.paths.some(isCode));
  const last = code.at(-1);
  const label = last && { ...last, message: git(repo, "show", "-s", "--format=%B", last.sha).trim() };
  const diff = label ?
    git(repo, "diff", "-U0", "--no-color", "--no-ext-diff", label.sha + "^1", label.sha, "--", ...label.paths.filter(isCode)) : "";
  return { prediction, code, label, diff };
}

type OpenPage = { path: string; text: string };
async function openTicket(base: string, paths: string[], subject: string) {
  for (const path of paths) {
    try {
      const response = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      if (response.status !== 200) continue;
      const text = readPage(await response.text()).text;
      if (text.includes(compact(subject))) return { path, text };
    } catch { /* Another link may open the ticket. */ }
  }
}

async function inspect(repo: string, head: string, tickets: Ticket[], seed: string, chosen: string | undefined, hasLine: boolean) {
  let pages = new Map<string, OpenPage>();
  let age = hasLine ? unchanged : codeMessage;
  let starts = startMessage;
  await withTree({ repo }, head, async dir => {
    const first = await renderBoard(dir, "check", async base => {
      const found = new Map<string, OpenPage>();
      const home = await fetchPage(base, "check").catch(() => null);
      if (!home || home.status !== 200) return found;
      const links = ticketLinks(home.html, base, tickets);
      for (const t of tickets) {
        const page = await openTicket(base, links.get(t.id) ?? [], t.subject);
        if (page) found.set(t.id, page);
      }
      return found;
    });
    if (first.status !== 200) return;
    starts = "";
    pages = first.visited ?? pages;
    if (!hasLine || !chosen) return;
    await writeFile(join(dir, seedPath), moveOpened(seed, chosen));
    const target = tickets.find(t => t.id === chosen)!;
    const control = tickets.find(t => t.id !== chosen && pages.has(t.id));
    const second = await renderBoard(dir, "check", async base => {
      const readAgain = (t: Ticket) => {
        const page = pages.get(t.id);
        return page && openTicket(base, [page.path], t.subject);
      };
      const after = await readAgain(target);
      const other = control && await readAgain(control);
      if (!after || after.text === pages.get(chosen)?.text) return unchanged;
      if (!control || !other || other.text !== pages.get(control.id)?.text) return controlChanged;
      return "";
    });
    if (second.status === 200) age = second.visited ?? unchanged;
  }, "copy").catch(() => { /* Keep the results of any completed render. */ });
  return { pages, starts, age };
}

export async function checkTicketPages(repo: string, head: string) {
  const tree = snapshot(repo, head);
  const raw = tree.read(path);
  const refs = references(raw);
  const seed = tree.read(seedPath);
  const { tickets }: BoardData = JSON.parse(seed);
  const chosen = chosenTicket(raw, seed, refs.data?.line);
  const codeText = refs.code && tree.read(refs.code.path);
  const hasLine = !!(refs.code && codeText && refs.code.line <= codeText.replace(/\n$/, "").split("\n").length);
  const { pages, starts, age } = await inspect(repo, head, tickets, seed, chosen, hasLine);
  const text = chosen && pages.get(chosen)?.text || "";
  const missing = tickets.find(t => !pages.has(t.id));
  const line = refs.data && seed.split("\n")[refs.data.line - 1];
  const values = (line || "").matchAll(/"(?:[^"\\]|\\.)*"\s*:\s*("(?:[^"\\]|\\.)*")/g);
  const dataShown = [...values].some(m => {
    const value = compact(JSON.parse(m[1]));
    return value && text.includes(value);
  });
  const history = ticketHistory(repo, head);
  const sameSeed = history.prediction && tree.files.has(seedPath) &&
    git(repo, "ls-tree", "--format=%(objectname)", history.prediction, "--", seedPath).trim() ===
    git(repo, "rev-parse", head + ":" + seedPath).trim();
  return [
    result("P2.1-V1", starts),
    result("P2.1-V2", missing ? "Ticket " + missing.id + " has no page that opens from the board. Ask your assistant for a page for each ticket, linked from the board." : ""),
    result("P2.1-V3", !history.prediction ? "Save and send your P2.1 prediction before the first code change." :
      history.code.length ? "" : "There is no code change yet."),
    result("P2.1-V4", dataShown ? "" : "Name the line in `src/seed/tickets.json` that holds a value shown on the ticket's page, like `src/seed/tickets.json:12`."),
    result("P2.1-V5", age),
    result("P2.1-V6", sameSeed ? "" : "Put `src/seed/tickets.json` back exactly as it was before you changed it."),
    result("P2.1-V7", labelProblem(history.code.length >= 2, history.label, history.diff, text)),
    result("P2.1-V8", noteProblem(note(raw))),
  ];
}
