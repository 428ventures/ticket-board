import { notePath } from "../../course/checks/registry";

export const manual = 'git add -A\ngit commit -m "<why>"\ngit push origin main';

export function message(page: string, hand: boolean) {
  return "Hand in " + page.toUpperCase() + (hand ? " (by hand)" : "");
}

export function noteLink(remote: string, sha: string, short: string, page: string) {
  const match = /^(?:https:\/\/github\.com\/|ssh:\/\/(?:git@)?github\.com\/|git@github\.com:)([\w-]+)\/([\w.-]+?)\/?$/i.exec(remote);
  const path = notePath(page);
  if (!match) return "No GitHub copy yet. Your note at this commit: " + short + " " + path;
  return "https://github.com/" + match[1] + "/" + match[2].replace(/\.git$/, "") + "/blob/" + sha + "/" + path;
}
