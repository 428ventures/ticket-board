import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { renderBoard } from "../../scripts/serve-board";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { withTree } from "./lib/worktree";

vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("../../scripts/serve-board", async original => ({
  ...await original<typeof import("../../scripts/serve-board")>(), renderBoard: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it.each([
  ["checks all seven rows in one checkout", "on_hold", 0],
  ["rejects a late prediction", "on_hold", 3],
  ["rejects a code from the table", "closed", 5],
  ["reserves waiting_for_part", "waiting_for_part", 5],
  ["detects a ticket left changed", "on_hold", 6],
  ["rejects a late prediction when the status commit also changes code", "on_hold", 3, true],
] as const)("%s", async (_name, code, failingRow, ...extra) => {
  const statusTouchesCode = extra.length > 0;
  const { checkStatusWords } = await import("./p2-2");
  const dir = mkdtempSync(join(tmpdir(), "p22-"));
  const write = (file: string, value: string) => writeFileSync(join(dir, file), value);
  const save = (message: string) => {
    git(dir, "add", ".");
    git(dir, "-c", "user.name=Learner", "-c", "user.email=learner@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", message);
  };
  try {
    for (const folder of ["course/p2", "src/seed", "app/detail/[id]"]) mkdirSync(join(dir, folder), { recursive: true });
    git(dir, "init", "-q");
    const tickets = ["First", "Second"].map((subject, i) => ({ id: "T-" + i, status: "new", subject }));
    const seed = "src/seed/tickets.json";
    const statuses = ["new", "open", "resolved"];
    write(seed, JSON.stringify({ tickets, statuses }));
    save("Start the board");
    const predict = () => {
      write("course/p2/p2.2.md", fields.map(f => "## " + f + "\n" + (({
        "What happened": "I read app/words.ts:1 today",
        "What I changed by hand": 'I added `' + code + '` "Paused for now"',
        Time: "5",
      } as Record<string, string>)[f] ?? "Three predicted ticket labels")).join("\n\n"));
      save("Predict the words");
    };
    if (failingRow !== 3) predict();
    write("app/detail/[id]/page.tsx", 'import "../../words"');
    write("app/words.ts", 'export const words = ["Received","Done","Being worked on"];');
    save("Show status words");
    if (failingRow === 3) predict();
    if (failingRow === 6) tickets[0].subject = "Still changed";
    write(seed, JSON.stringify({ tickets, statuses: [...statuses, code] }));
    if (statusTouchesCode) write("app/words.ts", 'export const words = ["Received","Done","Being worked on","Paused for now"];');
    save("Add my status");
    vi.mocked(withTree).mockImplementation(async (_ctx, _ref, visit) => visit(dir, dir));
    const current = () => JSON.parse(readFileSync(join(dir, seed), "utf8")).tickets as typeof tickets;
    const words = (status: string) => status === "new" ? "RECEIVED" : "Paused for now";
    const home = () => current().map(t => '<article><a href="/detail/' + t.id + '">' + t.subject + '</a><p>' + words(t.status) + '</p></article>').join("");
    vi.stubGlobal("fetch", async (url: string) => {
      const t = current().find(t => url.endsWith("/" + t.id));
      return new Response(t ? t.subject + " " + words(t.status) : home());
    });
    vi.mocked(renderBoard).mockImplementation(async (_dir, _mode, visit) => ({
      status: 200, html: home(), visited: await visit?.("http://board.test"),
    }));
    const rows = await checkStatusWords(dir, "HEAD");
    expect(rows.map(r => [r.id, r.pass])).toEqual(
      Array.from({ length: 7 }, (_, i) => ["P2.2-V" + (i + 1), i + 1 !== failingRow]));
    expect(withTree).toHaveBeenCalledTimes(1);
    expect(renderBoard).toHaveBeenCalledTimes(failingRow === 5 ? 1 : 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
