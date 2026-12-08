import { isDeepStrictEqual } from "node:util";
import type { BoardData } from "../../../src/domain/board";
import { compact } from "./text";

export const statusWords = {
  new: "Received",
  open: "Being worked on",
  waiting_on_customer: "Waiting for the customer to reply",
  resolved: "Solved",
  closed: "Done",
};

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
