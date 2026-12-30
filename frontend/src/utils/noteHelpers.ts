import { sanitizeHtml } from './sanitize';

// Decoded in one pass, so a decoded entity is never decoded again (&amp;lt; stays &lt;)
const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
};

export const extractPlainText = (html: string): string => {
  const clean = sanitizeHtml(html);
  return clean
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(
      /&(nbsp|amp|lt|gt|quot|#39);/gi,
      (_match, name: string) => ENTITIES[name.toLowerCase()],
    )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
};

export const deriveAutoTitle = (html: string, maxWords = 5): string => {
  const text = extractPlainText(html);
  if (!text) {
    return 'Untitled Note';
  }

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'Untitled Note';
  }

  const snippet = words.slice(0, maxWords).join(' ');
  return snippet.slice(0, 200);
};

export interface NoteSummaryResult {
  summary: string;
  wordCount: number;
}

export const summarizeNoteText = (html: string): NoteSummaryResult => {
  const text = extractPlainText(html);
  if (!text) {
    return {
      summary: 'Add some content to generate a summary.',
      wordCount: 0,
    };
  }

  const normalized = text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = normalized.split(' ').filter(Boolean);
  const sentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let summary = '';
  if (sentences.length > 1) {
    summary = sentences.slice(0, 2).join(' ');
  } else if (words.length > 35) {
    summary = `${words.slice(0, 35).join(' ')}...`;
  } else {
    summary = normalized;
  }

  return {
    summary,
    wordCount: words.length,
  };
};
