import { expect, it } from "vitest";
import { loadBoard } from "../../../src/domain/board";
import { emptyColumnProblem, fillEmptyStatuses } from "./empty";

const failure = "Your empty column shows nothing. Ask your assistant to say in words that it is empty.";
const subjects = "Zephyr Quokka";

it("fills each empty status with two distinct copies without changing the seed", () => {
  const { data } = loadBoard();
  const ticket = { ...data.tickets[0], id: "T-901", subject: subjects };
  const seed = { ...data, statuses: [ticket.status, "waiting", "closed"], tickets: [ticket] };
  const original = structuredClone(seed);
  const filled = fillEmptyStatuses(seed);
  expect(seed).toEqual(original);
  expect(filled.tickets[0]).toEqual(ticket);
  const added = filled.tickets.slice(1);
  expect(added.map(t => t.status)).toEqual(["waiting", "waiting", "closed", "closed"]);
  expect(new Set(filled.tickets.map(t => t.id)).size).toBe(5);
  expect(new Set(added.map(t => t.subject)).size).toBe(4);
  const seedWords = JSON.stringify(seed).toLowerCase().match(/\p{L}+/gu);
  for (const { id, status, subject, ...rest } of added) {
    expect({ ...rest, id, status, subject }).toEqual({ ...ticket, id, status, subject });
    expect(subject).toMatch(/^\p{L}+( \p{L}+)*$/u);
    for (const word of subject.toLowerCase().split(" ")) expect(seedWords).not.toContain(word);
  }
  expect(fillEmptyStatuses(filled)).toEqual(filled);
});

it.each([
  ["empty message", "Closed NO tickets here", "Closed", ""],
  ["heading only", "Closed", "Closed", failure],
  ["hidden column", "", "Closed", failure],
  ["plural count only", "Closed 0 tickets", "Closed 2 tickets", failure],
  ["added subjects only", "", "", failure],
])("compares visible word frequencies for %s", (_, before, after, expected) => {
  const common = "Open No tickets here";
  expect(emptyColumnProblem(common + " " + before, common + " " + after + " " + subjects)).toBe(expected);
});
