import { expect, it } from "vitest";

it("reads six fields, ignores hints and reports the first field still needing words", async () => {
  const { note, noteProblem, fields } = await import("./note");
  const raw = fields.map(field => "## " + field + "\r\n<!-- sample words here -->\r\n" +
    (field === "Time" ? "25 minutes" : "Tiles fit together")).join("\r\n");
  expect(noteProblem(note(raw))).toBe("");
  expect(noteProblem(note(raw.replace("Tiles fit together", "I am a")))).toContain("What I asked for");
  expect(noteProblem(note(raw.replace("25 minutes", "some minutes")))).toContain("Time");
});

it("treats the counts hint in the P1.2 form as an empty answer", async () => {
  const { readFileSync } = await import("node:fs");
  const { note } = await import("./note");
  const raw = readFileSync("course/p1/p1.2.md", "utf8");
  expect(raw).toContain("If the board already showed the counts, say so and that you asked for nothing.");
  expect(note(raw)["What I asked for"]).toBe("");
});
