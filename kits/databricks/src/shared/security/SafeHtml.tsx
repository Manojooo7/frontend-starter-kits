/**
 * The single permitted use of `dangerouslySetInnerHTML` in this codebase.
 *
 * React escapes text nodes automatically, so XSS in a React SPA arrives almost
 * exclusively through the escape hatches. Rather than auditing every call site
 * forever, we allow exactly one and point the lint rule at everything else:
 * `react/no-danger` is an error repo-wide, with a single
 * config-level override for this file. That turns "can this app
 * be XSS'd through innerHTML?" into a one-file review question, which is the
 * answer an auditor wants.
 *
 * The override lives in `eslint.config.js` rather than as an inline
 * `eslint-disable` on purpose: a config entry is visible to anyone auditing the
 * ruleset, whereas an inline comment is only visible to someone who already
 * opened this file.
 *
 * The allowlist itself lives in `./sanitizeHtml` — this file is only the React
 * binding.
 */

import { useMemo, type HTMLAttributes } from 'react';
import { sanitizeHtml } from './sanitizeHtml';

/**
 * Render server-supplied rich text.
 *
 * @param {object} props
 * @param {string} props.html Untrusted HTML string.
 * @param {string} [props.as='div'] Wrapper element tag name.
 * @param {string} [props.className]
 * @returns {import('react').ReactElement}
 *
 * @example
 * <SafeHtml html={notice.bodyHtml} className="prose" />
 */
type SafeHtmlProps = {
  html: unknown;
  as?: 'div' | 'span' | 'p' | 'section' | 'article';
  className?: string;
} & Omit<HTMLAttributes<HTMLElement>, 'dangerouslySetInnerHTML' | 'children'>;

export default function SafeHtml({ html, as: Tag = 'div', className, ...rest }: SafeHtmlProps) {
  // Sanitising inside render is intentional. Memoising on `html` means a
  // changed payload is always re-sanitised and an unchanged one costs nothing —
  // there is no cache to go stale and no path that renders un-sanitised input.
  const clean = useMemo(() => sanitizeHtml(html), [html]);

  return <Tag className={className} dangerouslySetInnerHTML={{ __html: clean }} {...rest} />;
}
