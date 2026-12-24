import DOMPurify from 'dompurify';

export const sanitizeHtml = (dirtyHtml: string): string =>
  DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
  });

export const formatRelativeDate = (isoDate: string): string => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};
