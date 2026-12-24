import { decodeHTML } from "entities";

const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "dd",
  "details",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "td",
  "th",
  "tr",
  "ul",
]);

const startsTag = (next: string | undefined): boolean =>
  next !== undefined && /[a-zA-Z/!?]/.test(next);

const readTagName = (html: string, start: number): string => {
  let i = start + 1;
  if (html[i] === "/") i++;
  while (i < html.length && /\s/.test(html[i])) i++;
  const nameStart = i;
  while (i < html.length && /[a-zA-Z0-9]/.test(html[i])) i++;
  return html.slice(nameStart, i).toLowerCase();
};

// Single pass over the input (no backtracking regex), so the cost stays linear
// even for hostile input such as thousands of unclosed "<". Quotes inside a tag
// are tracked so a ">" in an attribute value does not end the tag early.
export const htmlToText = (html = ""): string => {
  const parts: string[] = [];
  let textStart = 0;
  let inTag = false;
  let quote = "";

  for (let i = 0; i < html.length; i++) {
    const ch = html[i];
    if (!inTag) {
      if (ch === "<" && startsTag(html[i + 1])) {
        const tagName = readTagName(html, i);
        parts.push(html.slice(textStart, i));
        if (BLOCK_TAGS.has(tagName)) {
          parts.push(" ");
        }
        inTag = true;
        if (html.startsWith("<!--", i)) {
          // Quotes mean nothing in a comment, so jump to its end. An unclosed one hides the rest.
          const end = html.indexOf("-->", i + 2);
          if (end === -1) break;
          i = end + 1; // the next character is the closing ">"
        }
      }
    } else if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      inTag = false;
      textStart = i + 1;
    }
  }
  if (!inTag) parts.push(html.slice(textStart));

  return decodeHTML(parts.join("")).replace(/\s+/g, " ").trim();
};
