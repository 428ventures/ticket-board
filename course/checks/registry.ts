export const trainings = ["p1.0", "p1.1", "p1.2"];

export function select(paths: string[]) {
  return trainings.slice(1).filter(page => paths.includes("course/p1/" + page + ".md"));
}
