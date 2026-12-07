import { checkPort, parsePort } from "./port.mjs";

const args = process.argv.slice(2);
let port;
try {
  port = parsePort(process.env.PORT);
  await checkPort(port);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

process.argv.splice(2, args.length, "dev", ...args, "--port", String(port));
await import("./next.mjs");
