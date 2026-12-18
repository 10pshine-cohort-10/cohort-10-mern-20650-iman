import { sanitizeHtml } from './sanitize';

export const extractPlainText = (html: string): string => {
  const clean = sanitizeHtml(html);
  return clean
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
};

export const deriveAutoTitle = (html: string, maxWords = 5): string => {
  const text = extractPlainText(html);
  if (!text) {
    return 'Untitled Note';
  }

  const firstLine = text.split('\n').find((line) => line.trim().length > 0) ?? text;
  const words = firstLine.trim().split(/\s+/).filter(Boolean);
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
