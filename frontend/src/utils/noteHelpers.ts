import { sanitizeHtml } from './sanitize';

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'with',
  'this',
  'from',
  'have',
  'are',
  'was',
  'were',
  'will',
  'your',
  'about',
  'into',
  'not',
  'but',
  'you',
  'can',
  'all',
  'has',
  'had',
  'its',
  'our',
  'they',
]);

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
  keyPoints: string[];
  wordCount: number;
  readingTimeMin: number;
}

export const summarizeNoteText = (html: string): NoteSummaryResult => {
  const text = extractPlainText(html);
  if (!text) {
    return {
      summary: 'Add some content to generate an AI summary.',
      keyPoints: [],
      wordCount: 0,
      readingTimeMin: 0,
    };
  }

  const normalized = text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = normalized.split(' ').filter(Boolean);
  const readingTimeMin = Math.max(1, Math.ceil(words.length / 200));

  const sentences = normalized
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (sentences.length <= 2) {
    const summary =
      words.length > 35 ? `${words.slice(0, 35).join(' ')}...` : normalized;
    return {
      summary,
      keyPoints: sentences,
      wordCount: words.length,
      readingTimeMin,
    };
  }

  const frequencies = new Map<string, number>();
  for (const raw of words) {
    const word = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (word.length > 2 && !STOPWORDS.has(word)) {
      frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
    }
  }

  const scored = sentences.map((sentence, index) => {
    const tokens = sentence.toLowerCase().split(/\s+/);
    let score = index === 0 ? 1.5 : 0;
    for (const token of tokens) {
      const clean = token.replace(/[^a-z0-9]/g, '');
      score += frequencies.get(clean) ?? 0;
    }
    return { sentence, index, score: score / Math.max(tokens.length, 1) };
  });

  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index);

  const keyPoints = top.map((item) => item.sentence);
  return {
    summary: keyPoints.join(' '),
    keyPoints,
    wordCount: words.length,
    readingTimeMin,
  };
};

export const exportNoteAsMarkdown = (title: string, html: string, tags: string[]): void => {
  const safeTitle = title.trim() || deriveAutoTitle(html, 5);
  const plain = extractPlainText(html);
  const tagsLine = tags.length > 0 ? `\nTags: ${tags.map((t) => `#${t}`).join(' ')}\n` : '';
  const content = `# ${safeTitle}\n${tagsLine}\n${plain}\n`;

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const slug = safeTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'note';
  anchor.href = url;
  anchor.download = `${slug}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
};
