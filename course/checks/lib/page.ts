import { compact } from "./text";
import type { Ticket } from "../../../src/domain/board";

export const placeholderName = "My ticket board";
type Entry = Pick<Ticket, "id" | "subject" | "status">;

export function nameProblem(name: string, text: string) {
  const value = compact(name);
  return value && value !== placeholderName && text.includes(value) ? "" : "Give the board your own name in settings and show it on the page.";
}
export function missingTicket(tickets: Entry[], text: string) {
  const missing = tickets.find(t => !text.includes(t.subject));
  return missing ? "Show the subject of ticket " + missing.id + " on the board." : "";
}

// Locate subjects in reading order, including repeated appearances.
function runs(tickets: Entry[], text: string) {
  const hits = tickets.flatMap(ticket => {
    const matches = [];
    let start = text.indexOf(ticket.subject);
    while (ticket.subject && start >= 0) {
      const end = start + ticket.subject.length;
      matches.push({ start, end, status: ticket.status });
      start = text.indexOf(ticket.subject, end);
    }
    return matches;
  }).sort((a, b) => a.start - b.start);
  const groups: typeof hits = [];
  for (const hit of hits) {
    const last = groups.at(-1);
    if (last?.status === hit.status) last.end = hit.end;
    else groups.push(hit);
  }
  return groups;
}
export function groupingProblem(tickets: Entry[], text: string) {
  const groups = runs(tickets, text);
  const split = groups.find((group, i) => groups.slice(i + 1).some(later => later.status === group.status));
  if (split) return "Keep all tickets with status " + split.status + " together.";
  return missingTicket(tickets, text);
}
export function countProblem(tickets: Entry[], text: string) {
  const incomplete = groupingProblem(tickets, text);
  if (incomplete) return incomplete;
  let previousEnd = 0;
  for (const group of runs(tickets, text)) {
    const count = tickets.filter(t => t.status === group.status).length;
    const prefix = text.slice(previousEnd, group.start);
    if (!new RegExp("\\b" + count + "\\b").test(prefix)) return "Show the ticket count before the first subject in " + group.status + ".";
    previousEnd = group.end;
  }
  return "";
}

const codeWords = new Set("const let var return function classname class id h h1 h2 h3 div span main header strong b section export default string title style import from".split(" "));
function words(value: string) {
  return value.toLowerCase().match(/\p{L}+[\p{L}\d]*/gu) ?? [];
}
export function headingProblem(diff: string, headings: string) {
  const lines = diff.split("\n");
  const side = (sign: string) => words(lines.filter(s => s.startsWith(sign) && !s.startsWith(sign.repeat(3))).join(" "));
  const removed = new Set(side("-"));
  const added = side("+").filter(word => !removed.has(word) && !codeWords.has(word));
  const shown = new Set(words(headings));
  return added.length && added.every(word => shown.has(word)) ? "" : "Show the new words from your by-hand edit in a heading.";
}
