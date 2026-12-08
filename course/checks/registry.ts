export const trainings = ["p1.0", "p1.1", "p1.2", "p1.3"];

export function select(paths: string[]) {
  return trainings.slice(1).filter(page => paths.includes("course/p1/" + page + ".md"));
}

export function boardOptions(selected: string[]) {
  return { emptyColumn: selected.includes("p1.1") };
}
