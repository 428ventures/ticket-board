import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchPage, renderBoard } from "../../scripts/serve-board";
import type { BoardData, Ticket } from "../../src/domain/board";
import ts from "typescript";
import { usedFiles } from "./lib/imports";
import { routeFile } from "./lib/route-file";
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

const invalidLine = "Name a line in the ticket page or in a file it uses: the line that works out how long the ticket has been open.";

function pathAliases(tree: ReturnType<typeof snapshot>): Record<string, string[]> {
  try {
    const parsed = ts.parseConfigFileTextToJson("tsconfig.json", tree.read("tsconfig.json"));
    const paths = parsed.config?.compilerOptions?.paths;
    if (!parsed.error && paths && typeof paths === "object" && !Array.isArray(paths))
      return Object.fromEntries(Object.entries(paths).filter((pair): pair is [string, string[]] =>
        Array.isArray(pair[1]) && pair[1].every(value => typeof value === "string")));
  } catch { /* An unreadable config has no aliases. */ }
  return {};
}

async function inspect(repo: string, head: string, tickets: Ticket[], seed: string, chosen: string | undefined, lineProblem: (url?: string) => string) {
  let pages = new Map<string, OpenPage>();
  let age = lineProblem();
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
    const before = chosen ? pages.get(chosen) : undefined;
    age = lineProblem(before?.path);
    if (age || !before) return;
    age = unchanged;
    const target = tickets.find(t => t.id === chosen)!;
    const control = tickets.find(t => t.id !== chosen && pages.has(t.id));
    const controlPage = control && pages.get(control.id);
    const renderPair = async (data: string) => {
      await writeFile(join(dir, seedPath), data);
      const rendered = await renderBoard(dir, "check", async base => ({
        target: (await openTicket(base, [before.path], target.subject))?.text,
        control: control && controlPage && (await openTicket(base, [controlPage.path], control.subject))?.text,
      }));
      return rendered.status === 200 ? rendered.visited : undefined;
    };
    const moved = moveOpened(seed, target.id);
    let baseline = { target: before.text, control: controlPage?.text };
    let after = await renderPair(moved);
    if (after && baseline.control !== undefined && after.control !== undefined && after.control !== baseline.control) {
      const restored = await renderPair(seed);
      if (!restored?.target || restored.control === undefined) return;
      baseline = { target: restored.target, control: restored.control };
      after = await renderPair(moved);
    }
    if (!after) return;
    if (after.control !== undefined && after.control !== baseline.control) age = controlChanged;
    else if (after.target && after.target !== baseline.target) age = after.control === undefined ? controlChanged : "";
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
  const lineProblem = (url?: string) => {
    if (!refs.code) return codeMessage;
    if (!url) return invalidLine;
    const entry = routeFile([...tree.files], url);
    if (!entry || !usedFiles(entry, tree.read, file => tree.files.has(file), pathAliases(tree)).has(refs.code.path))
      return invalidLine;
    return tree.read(refs.code.path).split("\n")[refs.code.line - 1]?.trim() ? "" : invalidLine;
  };
  const { pages, starts, age } = await inspect(repo, head, tickets, seed, chosen, lineProblem);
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
