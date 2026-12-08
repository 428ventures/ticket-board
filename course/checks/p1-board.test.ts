import { expect, it, vi } from "vitest";
import { renderBoard } from "../../scripts/serve-board";
import { withTree } from "./lib/worktree";
import { checkFirstBoard, inspectBoard } from "./p1-board";

vi.mock("../../scripts/serve-board", () => ({ renderBoard: vi.fn() }));
vi.mock("./lib/commits", () => ({ commits: () => [] }));
vi.mock("./lib/repository", () => ({
  snapshot: () => ({
    read(path: string) {
      if (path === "src/seed/tickets.json") return JSON.stringify({ statuses: ["closed"], tickets: [] });
      if (path === "config/board.settings.json") return JSON.stringify({ name: "Board" });
      return "";
    },
  }),
}));
vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("node:fs/promises", () => ({ writeFile: vi.fn() }));

it("asks for a board that works with every column filled when only the second build fails", async () => {
  vi.mocked(withTree).mockImplementation((_ctx, _ref, inspect) => inspect("tree", "temp"));
  vi.mocked(renderBoard).mockResolvedValueOnce({ status: 200, html: "<h1>Board</h1>" })
    .mockRejectedValueOnce(new Error("Build failed"));
  const board = await inspectBoard(".", "HEAD", "HEAD", { emptyColumn: true });
  expect(renderBoard).toHaveBeenCalledTimes(2);
  expect(checkFirstBoard(board).find(row => row.id === "P1.1-V7")?.message).toBe(
    "Your board stopped when the empty column got tickets. Ask your assistant to make the board work when every column has tickets.",
  );
});
