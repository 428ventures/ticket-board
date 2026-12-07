export type Commit = {
  sha: string;
  message: string;
  paths: string[];
  p11Prediction: boolean;
  p12Prediction: boolean;
};

export function isCode(path: string) {
  return path === "package.json" || /^(app|tests)\//.test(path) || (path.startsWith("src/") && !path.startsWith("src/seed/"));
}
export function predictionProblem(history: Commit[]) {
  const firstCode = history.findIndex(c => c.paths.some(isCode));
  if (firstCode < 0) return "There is no code change yet.";
  const prediction = history.findIndex(c => c.p11Prediction);
  if (prediction === firstCode) return "The prediction and code are in the same commit, hand in the prediction first.";
  return prediction >= 0 && prediction < firstCode ? "" : "Hand in your request and prediction before the first code change.";
}
export function secondHistory(history: Commit[]) {
  const start = history.findIndex(c => c.p12Prediction);
  const later = start < 0 ? [] : history.slice(start + 1);
  const hand = later.findLast(c => /P1\.2/i.test(c.message) && /by hand/i.test(c.message));
  return { started: start >= 0, later, hand };
}
type SecondHistory = ReturnType<typeof secondHistory>;
export function handPaths(hand: Commit) {
  return hand.paths.filter(path => !/^course\/p1\/[^/]+\.md$/.test(path) && path !== "course/time-log.md");
}
export function handProblem({ started, hand }: SecondHistory) {
  if (!started) return "Hand in your prediction first.";
  if (!hand) return "Hand in the empty-column words with --by-hand.";
  return handPaths(hand).length === 1 ? "" : "Hand in just the one file you changed by hand.";
}
export function foundProblem({ started, later, hand }: SecondHistory, field: string, files: Set<string>) {
  if (!started) return "Hand in your prediction first.";
  for (const match of field.matchAll(/`([^`\n]+)`/g)) {
    const path = match[1].replace(/^\.\//, "");
    if (files.has(path) && isCode(path) && later.some(c => c !== hand && c.paths.includes(path))) return "";
  }
  return "Under What happened, put the path of the file changed for the count in backticks.";
}
