export interface OutlineHeading {
  id: string;
  text: string;
  level: number;
  element: HTMLElement;
}

const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';
const CONTENT_SELECTORS = [
  'article',
  'main',
  '[role="main"]',
  '.article-content',
  '.post-content',
  '.entry-content',
  '.markdown-body',
];
const EXCLUDED_SELECTOR = [
  'nav',
  'footer',
  'aside',
  '[role="navigation"]',
  '[aria-hidden="true"]',
  '.comments',
  '.comment',
  '.recommendations',
  '.related-posts',
  '.sidebar',
  '.toc',
  '.table-of-contents',
].join(',');

export function isHeadingVisible(element: HTMLElement): boolean {
  if (element.hidden || element.getAttribute('aria-hidden') === 'true') {
    return false;
  }

  const view = element.ownerDocument.defaultView;
  let current: HTMLElement | null = element;

  while (current) {
    if (current.hidden || current.getAttribute('aria-hidden') === 'true') {
      return false;
    }

    const style = view?.getComputedStyle(current);
    if (
      style?.display === 'none' ||
      style?.visibility === 'hidden' ||
      style?.contentVisibility === 'hidden'
    ) {
      return false;
    }
    current = current.parentElement;
  }

  return element.getClientRects().length > 0;
}

function contentScore(element: Element): number {
  const headingCount = element.querySelectorAll(HEADING_SELECTOR).length;
  const textLength = element.textContent?.trim().length ?? 0;
  return headingCount * 1_000 + Math.min(textLength, 20_000);
}

export function findContentRoot(document: Document): HTMLElement {
  const candidates = CONTENT_SELECTORS.flatMap((selector) =>
    Array.from(document.querySelectorAll<HTMLElement>(selector)),
  );

  const withHeadings = candidates.filter((element) => element.querySelector(HEADING_SELECTOR));
  const mostSpecific = withHeadings.filter(
    (candidate) =>
      !withHeadings.some(
        (other) => other !== candidate && candidate.contains(other),
      ),
  );
  const best = mostSpecific
    .sort((left, right) => contentScore(right) - contentScore(left))[0];

  return best ?? document.body ?? document.documentElement;
}

function slugify(text: string): string {
  const slug = text
    .toLocaleLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'section';
}

function ensureUniqueId(element: HTMLElement, usedIds: Set<string>): string {
  if (element.id && !usedIds.has(element.id)) {
    usedIds.add(element.id);
    return element.id;
  }

  const base = `article-outline-${slugify(element.textContent ?? '')}`;
  let id = base;
  let suffix = 2;

  while (usedIds.has(id) || element.ownerDocument.getElementById(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }

  element.id = id;
  usedIds.add(id);
  return id;
}

export function extractHeadings(document: Document): OutlineHeading[] {
  const root = findContentRoot(document);
  const usedIds = new Set<string>();

  return Array.from(root.querySelectorAll<HTMLElement>(HEADING_SELECTOR))
    .filter((element) => {
      const text = element.textContent?.trim();
      return (
        Boolean(text) &&
        isHeadingVisible(element) &&
        !element.closest(EXCLUDED_SELECTOR)
      );
    })
    .map((element) => ({
      id: ensureUniqueId(element, usedIds),
      text: element.textContent?.trim() ?? '',
      level: Number(element.tagName.slice(1)),
      element,
    }));
}
