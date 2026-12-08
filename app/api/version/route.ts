import { execFileSync } from "node:child_process";
import { version } from "../../../src/server/version";

export const dynamic = "force-static";

export function GET() {
  const commit = version(process.env, () =>
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  );
  return Response.json({ commit });
}
