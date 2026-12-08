import type { BoardData } from "../../../src/domain/board";

function words(text: string) {
  return text.toLowerCase().match(/\p{L}+/gu) ?? [];
}

export function fillEmptyStatuses(data: BoardData): BoardData {
  const occupied = new Set(data.tickets.map(ticket => ticket.status));
  const tickets = [...data.tickets];
  const ids = new Set(tickets.map(ticket => ticket.id));
  const usedWords = new Set(words(JSON.stringify(data)));
  let nextId = 901;
  for (const status of data.statuses) {
    if (occupied.has(status)) continue;
    for (let subject of ["Zephyr", "Quokka"]) {
      while (usedWords.has(subject.toLowerCase())) subject += "x";
      usedWords.add(subject.toLowerCase());
      while (ids.has("T-" + nextId)) nextId++;
      tickets.push({ ...data.tickets[0], id: "T-" + nextId++, status, subject });
    }
  }
  return { ...data, tickets };
}

export function emptyColumnProblem(textA: string, textB: string) {
  const remaining = new Map<string, number>();
  for (const word of words(textB)) remaining.set(word, (remaining.get(word) ?? 0) + 1);
  for (const word of words(textA)) {
    const count = remaining.get(word) ?? 0;
    if (count === 0) return "";
    remaining.set(word, count - 1);
  }
  return "Your empty column shows nothing. Ask your assistant to say in words that it is empty.";
}
