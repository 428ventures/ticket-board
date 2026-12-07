import { createRequire } from "node:module";

// Use the HTML parser that ships with Next.
type Element = {
  structuredText: string;
  querySelector(selector: string): Element | null;
  querySelectorAll(selector: string): Element[];
  remove(): void;
};
const { parse } = createRequire(import.meta.url)("next/dist/compiled/node-html-parser") as {
  parse(html: string): Element;
};
export const compact = (text: string) => text.replace(/\s+/g, " ").trim();

export function readPage(html: string) {
  const document = parse(html);
  for (const node of document.querySelectorAll("head,script,style,template,noscript")) node.remove();
  const body = document.querySelector("body") ?? document;
  return {
    text: compact(body.structuredText),
    headings: compact(body.querySelectorAll("h1,h2,h3").map(node => node.structuredText).join(" ")),
  };
}
