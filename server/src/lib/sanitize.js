/* --------------------------------------------------------------------------
   A very small HTML sanitizer for admin-authored copy.

   The public pages render two content strings with `dangerouslySetInnerHTML`
   (the review section notes). They are written by a signed-in administrator,
   but the stored value must still never be able to inject a script element,
   an inline event handler or a `javascript:` URL into a public page.

   Allowlist: a handful of inline formatting tags and links with an http(s) or
   mailto href. Everything else — attributes, scripts, styles, images — is
   removed rather than escaped, so the saved text stays readable.
   -------------------------------------------------------------------------- */

const ALLOWED_TAGS = new Set(['strong', 'em', 'b', 'i', 'br', 'span', 'a', 'p']);

const STRIP_COMMENT = /<!--[\s\S]*?-->/g;
const STRIP_SCRIPT_STYLE = /<\/?(script|style|iframe|object|embed|template|link|meta)[^>]*>/gi;
const STRIP_DANGEROUS_BLOCKS = /<(script|style|iframe|object|embed|template)[^>]*>[\s\S]*?<\/\1\s*>/gi;
const STRIP_ON_ATTRS = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

/* HTML entity references, written this way to keep the source readable. */
const AMP = String.fromCharCode(38) + 'amp;';
const LT = String.fromCharCode(38) + 'lt;';
const GT = String.fromCharCode(38) + 'gt;';
const QUOT = String.fromCharCode(38) + '#34;';
const APOS = String.fromCharCode(38) + '#39;';

/** Escapes a value so it can be used as plain text inside HTML. */
export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, AMP)
    .replace(/</g, LT)
    .replace(/>/g, GT)
    .replace(/"/g, QUOT)
    .replace(/'/g, APOS);
}

const safeHref = href => {
  const value = String(href).trim();
  if (/^(https?:|mailto:)/i.test(value)) return value;
  return '';
};

/**
 * Cleans a fragment of HTML written in the admin panel.
 * Plain text passes through escaped, so a typo can never become markup.
 */
export function sanitizeHtml(input) {
  if (typeof input !== 'string' || !input) return typeof input === 'string' ? input : '';
  // If there is no markup at all, treat the value as text.
  if (!/<[a-z!/]/i.test(input)) return escapeHtml(input.trim());

  let fragment = input
    .replace(STRIP_COMMENT, '')
    // Whole dangerous elements (tags *and* content) go first, so nothing of
    // their body can survive as visible text.
    .replace(STRIP_DANGEROUS_BLOCKS, '')
    .replace(STRIP_SCRIPT_STYLE, '')
    .replace(STRIP_ON_ATTRS, '');

  // Drop any tag that is not on the allowlist, keeping its inner text.
  fragment = fragment.replace(/<\/?([a-z0-9-]+)([^>]*)>/gi, (match, rawTag, attrs) => {
    const tag = String(rawTag).toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';

    // Keep only a validated href on anchors; no other attribute survives.
    if (tag !== 'a') return `<${match.startsWith('</') ? '/' : ''}${tag}>`;

    if (match.startsWith('</')) return '</a>';
    const hrefMatch = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs || '');
    const href = hrefMatch ? hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] : '';
    const safe = safeHref(href);
    const rel = ' rel="noopener"';
    return safe ? `<a href="${escapeHtml(safe)}"${rel}>` : '<a>';
  });

  return fragment.trim();
}

/**
 * The content paths that the public pages render as HTML.
 *
 * Only these go through `sanitizeHtml`. Every other field is stored as the
 * exact text the editor typed and escaped by React at render time — running
 * the HTML sanitizer over plain text used to turn every apostrophe into
 * `&#39;`, which then showed up literally on the page.
 */
const HTML_PATHS = new Set(['reviews.noteBody', 'reviews.noteBody2']);

/**
 * Recursively sanitizes a content patch. Strings on an HTML path are cleaned;
 * every other string is returned untouched. Non-string values (numbers,
 * booleans, arrays of either) pass through.
 */
export function sanitizeContent(value, path = '') {
  if (typeof value === 'string') return HTML_PATHS.has(path) ? sanitizeHtml(value) : value;
  if (Array.isArray(value)) {
    return value.map((entry, index) => sanitizeContent(entry, `${path}[${index}]`));
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      clean[key] = sanitizeContent(entry, path ? `${path}.${key}` : key);
    }
    return clean;
  }
  return value;
}