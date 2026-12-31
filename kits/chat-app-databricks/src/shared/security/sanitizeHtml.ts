/**
 * HTML sanitisation — the allowlist that `<SafeHtml>` enforces.
 *
 * Kept separate from the component so the security logic can be tested without
 * React, and so the component file exports a component and nothing else.
 *
 * Sanitisation is **allowlist-based**. Tags and attributes not named below are
 * removed. Extending either list is a security change and needs a code-owner
 * review, not a drive-by commit.
 */

import DOMPurify from 'dompurify';
import { safeUrl } from './safeUrl';

/**
 * Tags permitted in sanitised HTML.
 *
 * Deliberately excluded, and worth knowing why:
 * - `script`, `iframe`, `object`, `embed` — direct code execution.
 * - `style` — CSS can exfiltrate data through attribute selectors and
 *   background URLs. It is not the inert formatting tag it looks like.
 * - `form`, `input`, `button` — an injected form enables credential phishing
 *   that renders inside our own origin, with our own URL in the address bar.
 * - `svg`, `math` — both carry script-capable content and are a well-known
 *   mutation-XSS surface.
 * - `img` — omitted by default. A remote `src` is a tracking beacon that fires
 *   on render, and historically an `onerror` surface. Add it deliberately, per
 *   feature, if something genuinely needs it.
 *
 * @type {readonly string[]}
 */
const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'span',
  'div',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'small',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'a',
  'blockquote',
  'code',
  'pre',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
];

/**
 * Attributes permitted on the tags above.
 *
 * No `style` (CSS exfiltration). No `id` or `name` — DOM clobbering: an
 * injected `id="attributes"` shadows a real DOM property and can break or
 * subvert other scripts on the page. No `srcset`, no `formaction`.
 *
 * Event handlers are impossible here by construction rather than by rule: an
 * allowlist has no way to express `on*`.
 *
 * @type {readonly string[]}
 */
const ALLOWED_ATTR = ['href', 'title', 'lang', 'dir', 'colspan', 'rowspan', 'class'];

const SANITIZE_CONFIG = {
  ALLOWED_TAGS,
  ALLOWED_ATTR,
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: true,
  // Return a string, which is what the `dangerouslySetInnerHTML` handoff needs.
  RETURN_DOM: false,
  RETURN_DOM_FRAGMENT: false,
  // We only ever render fragments, never whole documents.
  WHOLE_DOCUMENT: false,
  // Guards against DOM-clobbering and `<template>`/`<slot>` smuggling.
  SANITIZE_DOM: true,
};

/**
 * Post-sanitisation pass over anchors.
 *
 * DOMPurify's own URI handling is sound, but routing every surviving `href`
 * through the same `safeUrl` allowlist the rest of the app uses means there is
 * one definition of "acceptable URL" rather than two that drift apart. It also
 * forces `rel` on external links.
 *
 * Registered once at module load. DOMPurify hooks are global to the singleton,
 * so registering per-render would stack duplicates on every mount.
 */
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (typeof node.getAttribute !== 'function' || !node.hasAttribute('href')) return;

  const checked = safeUrl(node.getAttribute('href'));

  if (checked === null) {
    // Drop the attribute, not the element: the link text stays readable, it
    // simply stops being clickable. Keeping a rejected URL would be the worse
    // failure, and removing the text would silently lose content.
    node.removeAttribute('href');
    return;
  }

  node.setAttribute('href', checked);

  // Anything not starting with `/` resolved to an absolute URL, so it left our
  // origin — `safeUrl` has already guaranteed it is `https:`, `mailto:` or `tel:`.
  if (!checked.startsWith('/')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

/**
 * Sanitise an HTML string.
 *
 * @param {unknown} dirty Untrusted HTML.
 * @returns {string} HTML containing only allowlisted tags and attributes.
 *
 * @example
 * sanitizeHtml('<p onclick="steal()">hi</p>')       // → '<p>hi</p>'
 * sanitizeHtml('<a href="javascript:x()">go</a>')   // → '<a>go</a>'
 */
export function sanitizeHtml(dirty: unknown): string {
  if (typeof dirty !== 'string' || dirty === '') return '';
  return DOMPurify.sanitize(dirty, SANITIZE_CONFIG);
}
