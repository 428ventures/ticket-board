import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { withTree } from "./lib/worktree";
import { renderBoard } from "../../scripts/serve-board";

vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("../../scripts/serve-board", async importOriginal => ({
  ...await importOriginal<typeof import("../../scripts/serve-board")>(), renderBoard: vi.fn(),
}));
afterEach(() => vi.unstubAllGlobals());

it("checks all eight rows across two renders in one checkout", async () => {
  const { checkTicketPages } = await import("./p2-1");
  const dir = mkdtempSync(join(tmpdir(), "p21-"));
  try {
    for (const folder of ["course/p2", "src/seed", "app"]) mkdirSync(join(dir, folder), { recursive: true });
    git(dir, "init", "-q");
    const save = (message: string) => {
      git(dir, "add", ".");
      git(dir, "-c", "user.name=Learner", "-c", "user.email=learner@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", message);
    };
    const tickets = ["First", "Second"].map((subject, i) => ({ id: "T-" + i, subject, opened: "2026-03-01T00:00:00Z" }));
    const seed = JSON.stringify({ tickets }, null, 2);
    const seedPath = join(dir, "src/seed/tickets.json");
    writeFileSync(seedPath, seed);
    const line = seed.split("\n").findIndex(s => s.includes('"First"')) + 1;
    const values = fields.map(f => "## " + f + "\n" + (f === "Time" ? "5" :
      f === "What happened" ? "I found these values `src/seed/tickets.json:" + line + "` `app/page.tsx:1`" : "My ticket page prediction"));
    writeFileSync(join(dir, "course/p2/p2.1.md"), values.join("\n\n"));
    save("Predict the page");
    writeFileSync(join(dir, "app/page.tsx"), 'const label = "Age";\n');
    save("Show ticket age");
    writeFileSync(join(dir, "app/page.tsx"), 'const label = "Days open";\n');
    save("Explain the unit");
    vi.mocked(withTree).mockImplementation(async (_ctx, _ref, inspect) => inspect(dir, dir));
    const page = { status: 200, html: tickets.map(t => '<a href="/detail/' + t.id + '">' + t.subject + '</a>').join("") };
    vi.mocked(renderBoard).mockImplementation(async (_cwd, _mode, visit) => ({
      ...page, visited: await visit?.("http://board.test"),
    }));
    vi.stubGlobal("fetch", async (url: string) => {
      if (String(url) === "http://board.test/") return new Response(page.html);
      const current: typeof tickets = JSON.parse(readFileSync(seedPath, "utf8")).tickets;
      const t = current.find(t => String(url).endsWith("/" + t.id));
      return t ? new Response(t.subject + " Days open " + t.opened) : new Response("", { status: 404 });
    });
    const rows = await checkTicketPages(dir, "HEAD");
    expect(rows.map(r => [r.id, r.message])).toEqual(
      Array.from({ length: 8 }, (_, i) => ["P2.1-V" + (i + 1), ""]));
    expect(withTree).toHaveBeenCalledTimes(1);
    expect(renderBoard).toHaveBeenCalledTimes(2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
