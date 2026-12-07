import { expect, it } from "vitest";

const load = async () => (await import("../src/domain/board")).loadBoard();

it("loads the board name and a list of categories", async () => {
  const { settings } = await load();
  expect(settings.name.trim()).toBeTruthy();
  expect(settings.categories.length).toBeGreaterThan(0);
  expect(settings.categories.every((name) => typeof name === "string" && name.trim())).toBe(true);
});

it("has six tickets from each company with consecutive ticket numbers", async () => {
  const { data } = await load();
  expect(data.companies).toEqual([
    { id: "juniper", name: "Juniper Tiles" }, { id: "orbit", name: "Orbit Bakery" },
  ]);
  expect(data.tickets.map(t => t.id).sort()).toEqual(Array.from({ length: 12 }, (_, i) => "T-" + (101 + i)));
  for (const { id } of data.companies) expect(data.tickets.filter(t => t.company === id)).toHaveLength(6);
});

it("keeps the five status codes in order and leaves the last column empty", async () => {
  const { data } = await load();
  expect(data.statuses).toEqual(["new", "open", "waiting_on_customer", "resolved", "closed"]);
  expect(new Set(data.tickets.map(t => t.status))).toEqual(new Set(data.statuses.slice(0, -1)));
});

it("uses distinct subjects of three to eight words with no digits or shorter subject inside", async () => {
  const { data } = await load();
  const subjects = data.tickets.map(t => t.subject.toLowerCase());
  for (const subject of subjects) {
    expect(subject).not.toMatch(/\d/);
    expect(subject.split(/\s+/).length).toBeGreaterThanOrEqual(3);
    expect(subject.split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(subjects.filter(other => other.includes(subject))).toHaveLength(1);
  }
});

it("gives each customer a sample address, message, category and ordered dates", async () => {
  const { data } = await load();
  for (const t of data.tickets) {
    expect(t.customer.name.trim()).toBeTruthy();
    expect(t.customer.email).toMatch(/^[^@\s]+@example\.com$/);
    expect(["Question", "Problem", "Request"]).toContain(t.category);
    expect(t.message.trim()).toBeTruthy();
    for (const date of [t.opened, t.updated]) {
      expect(date).toMatch(/^2026-(10|11)-\d\dT\d\d:\d\d:\d\dZ$/);
      expect(Number.isFinite(Date.parse(date))).toBe(true);
    }
    expect(Date.parse(t.updated)).toBeGreaterThanOrEqual(Date.parse(t.opened));
  }
  expect(data.tickets.filter(t => t.internalNote?.trim())).toHaveLength(6);
});

it("serves a healthy response", async () => {
  const { GET } = await import("../app/api/health/route");
  expect(await GET().json()).toEqual({ ok: true });
});
