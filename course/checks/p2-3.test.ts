import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
  ["passes all six rows after two separate fixes", "fixed", []],
  ["reports the missing update", "absent", [1, 4, 5]],
  ["rejects fixes included in the update itself", "early", [4]],
  ["rejects both fixes saved in one learner commit", "together", [4]],
  ["counts separate fixes made with the same learner email as the update", "same-email", []],
  ["rejects combined fixes even with the same learner email as the update", "same-email-together", [4]],
  ["counts a support-lead@example.com fix that adds no update record", "author", []],
  ["skips a later commit that adds another file under course/updates/", "later-update", [4]],
  ["counts a learner fix that edits an existing file under course/updates/", "edit-with-fix", []],
  ["reports the broken seed without losing the other rows", "broken", [2, 3, 4]],
  ["rejects a note naming the wrong seed line", "seed-line", [5]],
  ["rejects a code line without the new status", "code-line", [5]],
  ["accepts the words when the ticket data was changed back", "restored", []],
  ["uses the recipe from the update commit", "edited-record", []],
  ["reports missing words on the renamed ticket page", "page", [3]],
  ["reports an unfinished note", "note", [6]],
] as const)("%s", async (_name, scenario, failed) => {
  const { checkWhenItBreaks } = await import("./p2-3");
  const dir = mkdtempSync(join(tmpdir(), "board-reports-"));
  const write = (file: string, value: string) => writeFileSync(join(dir, file), value);
  const save = (message: string, lead = false) => {
    git(dir, "add", ".");
    git(dir, "-c", "user.name=" + (lead ? "Support lead" : "Learner"),
      "-c", "user.email=" + (lead ? "support-lead@example.com" : "learner@example.com"),
      "-c", "commit.gpgsign=false", "commit", "-qm", message);
  };
  try {
    git(dir, "init", "-q");
    for (const folder of ["course/updates", "course/p2", "src/seed", "app"]) mkdirSync(join(dir, folder), { recursive: true });
    const seed = "src/seed/tickets.json";
    const path = "course/updates/p2.3.json";
    const code = "app/status.ts";
    const label = "Being worked on";
    const original = '{ "statuses":["open","on_hold"], "tickets":[\n{"id":"T-1",\n"subject":"Parcel",\n"status":"open"},\n{"id":"T-2","subject":"Box","status":"on_hold"}]}';
    const renamed = original.replaceAll('"open"', '"in_progress"');
    const broken = renamed.replace('"Parcel",', '"Parcel"');
    const source = 'export const status = "in_progress";\nexport const label = "Being worked on";';
    write(seed, original);
    write("course/p2/p2.2.md", '## What I changed by hand\n\nI added `on_hold` "On hold"');
    save("Start");
    if (scenario !== "absent") {
      write(path, JSON.stringify({ page: "p2.3", message: "Change codes", faultLine: 3,
        steps: [{ renameStatus: { from: "open", to: "in_progress" } }, { dropCommaAfter: { ticket: "T-1", field: "subject" } }] }));
      write(seed, scenario === "early" ? renamed : broken);
      if (scenario === "early") write(code, source);
      save("Change codes", !["same-email", "same-email-together", "edit-with-fix"].includes(scenario));
    }
    if (scenario !== "early" && scenario !== "absent") {
      if (scenario !== "broken") {
        write(seed, scenario === "restored" ? original : renamed);
        if (scenario !== "together" && scenario !== "same-email-together") save("Let the board read tickets");
      }
      write(code, source);
      if (scenario === "later-update") write("course/updates/p2.4.json", "{}");
      if (scenario === "edit-with-fix") write(path, "{}");
      save("Show the right words", scenario === "author");
    }
    if (scenario === "edited-record") write(path, "{}");
    const refs = [seed + (scenario === "seed-line" ? ":1" : ":4"), code + (scenario === "code-line" ? ":2" : ":1")];
    write("course/p2/p2.3.md", fields.map(field => "## " + field + "\n\n" +
      (field === "What happened" ? "I fixed " + refs.join(" and ") : field === "Time" ? (scenario === "note" ? "" : "10") : "My two reports")).join("\n\n"));
    save("Describe the fixes");
    const home = '<a href="/detail/T-1">Parcel</a> ' + label + ' <a href="/detail/T-2">Box</a> On hold';
    vi.mocked(withTree).mockImplementation(async (_ctx, _ref, visit) => visit(dir, dir));
    vi.stubGlobal("fetch", async (url: string) => new Response(
      url.endsWith("T-1") ? "Parcel " + (scenario === "page" ? "Open" : label) : url.endsWith("T-2") ? "Box On hold" : home));
    vi.mocked(renderBoard).mockImplementation(async (_dir, _mode, visit) => {
      if (scenario === "broken") throw new Error("The board build failed.");
      return { status: 200, html: home, visited: await visit?.("http://board.test") };
    });
    const rows = await checkWhenItBreaks(dir, "HEAD");
    expect(rows.map(row => [row.id, row.pass])).toEqual(Array.from({ length: 6 }, (_v, i) =>
      ["P2.3-V" + (i + 1), !(failed as readonly number[]).includes(i + 1)]));
    if (scenario === "absent") expect(rows[0].message).toBe("Bring the update in with npm run get-update -- p2.3.");
    if (scenario === "page") expect(rows[2].message).toBe(`Ticket T-1's page does not show "${label}". Follow the ticket through the function that decides the words, and fix it there by hand.`);
    expect(renderBoard).toHaveBeenCalledTimes(1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
