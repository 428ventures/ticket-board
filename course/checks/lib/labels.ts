import type { CheckResult } from "./result";

const labels: Record<string, string> = {
  "P1.0-V1": "the board starts",
  "P1.0-V2": "your learner name is set",
  "P1.1-V1": "the board starts",
  "P1.1-V2": "your board's name is set",
  "P1.1-V3": "every ticket is listed",
  "P1.1-V4": "tickets grouped by status",
  "P1.1-V5": "your note's six fields are filled",
  "P1.1-V6": "prediction handed in before the code",
  "P1.1-V7": "the empty column says so in words",
  "P1.1-V8": "the board shows the settings' categories",
  "P1.2-V1": "the board starts",
  "P1.2-V2": "each column shows its count",
  "P1.2-V3": "the file you found holds the change",
  "P1.2-V4": "by hand: one file",
  "P1.2-V5": "your new empty-column words show",
  "P1.2-V6": "your note's six fields are filled",
  "P1.3-V1": "your note's six fields are filled",
  "P1.3-V2": "prediction sent before the categories",
  "P1.3-V3": "your categories commit holds the settings file only",
  "P1.3-V4": "your live link answers",
  "P1.3-V5": "the live board shows its name and your categories",
};
export function line(row: CheckResult) {
  const head = (row.pass ? "PASS " : "FAIL ") + row.id + " (" + labels[row.id] + ")";
  return row.pass ? head : head + "  " + row.message;
}
