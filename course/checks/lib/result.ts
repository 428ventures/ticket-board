export function result(id: string, message = "") {
  return { id, pass: message === "", message };
}
export type CheckResult = ReturnType<typeof result>;
