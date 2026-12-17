import { decodeHTML } from "entities";

const startsTag = (next: string | undefined): boolean =>
  next !== undefined && /[a-zA-Z/!?]/.test(next);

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
        parts.push(html.slice(textStart, i), " ");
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
