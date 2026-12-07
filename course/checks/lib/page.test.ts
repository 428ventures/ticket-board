import { expect, it } from "vitest";

const tickets = [
  { id: "T-1", subject: "Red tile sample", status: "new" },
  { id: "T-2", subject: "Blue glaze sample", status: "new" },
  { id: "T-3", subject: "Send another loaf", status: "open" },
];
const grouped = "open 1 Send another loaf new 2 Red tile sample Blue glaze sample";

it("reads body text and headings without script, style, comments or metadata", async () => {
  const { readPage } = await import("./text");
  expect(readPage("<head><title>noise</title></head><body><!-- note --><h2>Sara&#39;s &amp; Ali</h2><p>Cr&egrave;me&nbsp;  bun</p><script>noise</script><style>noise</style></body>"))
    .toEqual({ text: "Sara's & Ali Crème bun", headings: "Sara's & Ali" });
});

it("flags a blank, default or absent board name", async () => {
  const { nameProblem } = await import("./page");
  for (const name of ["", "  ", "My ticket board", "Other"]) expect(nameProblem(name, grouped)).toBeTruthy();
  expect(nameProblem("Tile desk", "Welcome to Tile desk")).toBe("");
});

it("names the first missing ticket", async () => {
  const { missingTicket } = await import("./page");
  expect(missingTicket(tickets, grouped)).toBe("");
  expect(missingTicket(tickets, "Red tile sample")).toContain("T-2");
});

it("accepts either column order and finds the first split status", async () => {
  const { groupingProblem } = await import("./page");
  expect(groupingProblem(tickets, grouped)).toBe("");
  expect(groupingProblem(tickets, "Red tile sample Send another loaf Blue glaze sample")).toContain("new");
  expect(groupingProblem(tickets, "")).toBeTruthy();
});

it("requires a standalone count before each populated run", async () => {
  const { countProblem } = await import("./page");
  expect(countProblem(tickets, grouped)).toBe("");
  for (const text of ["", grouped.replace("new 2", "new 12"), grouped.replace("open 1", "open"), grouped.replace("2 Red", "Red") + " 2"]) {
    expect(countProblem(tickets, text)).toBeTruthy();
  }
});

it("checks only new letter words from the changed lines inside headings", async () => {
  const { headingProblem } = await import("./page");
  const diff = "@@ -1 +1 @@\n-<h1>{name}</h1>\n+return <h1 className='title'>{name} Service queue</h1>";
  expect(headingProblem(diff.replace(" className='title'", ""), "Our SERVICE queue")).toBe("");
  expect(headingProblem(diff, "Service")).toBeTruthy();
  expect(headingProblem("", "Service")).toBeTruthy();
  expect(headingProblem("+<h1>Queue</h1>", "Queued")).toBeTruthy();
});

it("matches the board name with the spaces a reader sees on the page", async () => {
  const { nameProblem } = await import("./page");
  expect(nameProblem("  Support   requests  ", "Support requests")).toBe("");
  expect(nameProblem("My   ticket board", "My ticket board")).toBeTruthy();
});
