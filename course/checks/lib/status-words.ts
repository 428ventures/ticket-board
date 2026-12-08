import { isDeepStrictEqual } from "node:util";
import type { BoardData, Ticket } from "../../../src/domain/board";
import { compact, pageBody } from "./text";

export const statusWords = {
  new: "Received",
  open: "Being worked on",
  waiting_on_customer: "Waiting for the customer to reply",
  resolved: "Solved",
  closed: "Done",
};

export function ticketCard(html: string, tickets: Pick<Ticket, "id" | "subject">[], id: string) {
  const subject = tickets.find(t => t.id === id)?.subject;
  if (!subject) return;
  const body = pageBody(html);
  let deepest: typeof body | undefined;
  let maxDepth = -1;
  for (const element of [body, ...body.querySelectorAll("*")]) {
    if (!compact(element.structuredText).includes(compact(subject))) continue;
    let depth = 0;
    for (let parent = element.parentNode; parent; parent = parent.parentNode) depth++;
    if (depth > maxDepth) {
      deepest = element;
      maxDepth = depth;
    }
  }
  if (!deepest) return;
  const others = tickets.filter(t => t.id !== id).map(t => compact(t.subject));
  let card = deepest;
  while (card !== body && card.parentNode) {
    const text = compact(card.parentNode.structuredText);
    if (others.some(other => text.includes(other))) break;
    card = card.parentNode;
  }
  return compact(card.structuredText);
}

export function learnerStatus(field: string) {
  const match = /`([a-z][a-z_]*)`\s*(?:"([^"\n]+)"|“([^”\n]+)”)/.exec(field);
  const words = match && compact(match[2] ?? match[3]);
  if (match && words) return { code: match[1], words };
}

export function ticketsBack(before: BoardData, after: BoardData, code: string) {
  return !before.statuses.includes(code) && after.statuses.length === before.statuses.length + 1
    && isDeepStrictEqual(after.statuses.filter(status => status !== code), before.statuses)
    && isDeepStrictEqual(after.tickets, before.tickets);
}

export function addStatusTicket(data: BoardData, code: string) {
  const ticket = { ...data.tickets[0], id: "T-990", subject: "A ticket for your status", status: code };
  return { ...data, tickets: [...data.tickets, ticket] };
}
