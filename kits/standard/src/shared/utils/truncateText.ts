function normalizeMaxLength(maxLength: unknown) {
  if (maxLength === '' || maxLength === null || maxLength === undefined) {
    return null;
  }

  const numericMaxLength = Number(maxLength);

  if (!Number.isFinite(numericMaxLength) || numericMaxLength <= 0) {
    return null;
  }

  return Math.floor(numericMaxLength);
}

function normalizeText(value: unknown) {
  return value == null ? '' : String(value);
}

function normalizeEllipsis(ellipsis: unknown) {
  return ellipsis == null ? '' : String(ellipsis);
}

function trimToWordBoundary(text: string) {
  const trimmedText = text.trimEnd();

  for (let index = trimmedText.length - 1; index > 0; index -= 1) {
    if (trimmedText.charAt(index).trim() === '') {
      return trimmedText.slice(0, index).trimEnd();
    }
  }

  return trimmedText;
}

/**
 * `maxLength` is the maximum final displayed length, including the ellipsis.
 * For example, maxLength 10 with "..." returns at most 10 characters.
 */
export interface TruncateOptions {
  maxLength?: number | string | null;
  wordWrap?: boolean;
  ellipsis?: string;
}

export function truncateText(
  value: unknown,
  { maxLength, wordWrap = false, ellipsis = '...' }: TruncateOptions = {},
) {
  const originalText = normalizeText(value);
  const resolvedMaxLength = normalizeMaxLength(maxLength);
  const resolvedEllipsis = normalizeEllipsis(ellipsis);

  if (!resolvedMaxLength || originalText.length <= resolvedMaxLength) {
    return {
      text: originalText,
      originalText,
      isTruncated: false,
    };
  }

  if (resolvedEllipsis.length >= resolvedMaxLength) {
    return {
      text: resolvedEllipsis.slice(0, resolvedMaxLength),
      originalText,
      isTruncated: true,
    };
  }

  const sliceLength = resolvedMaxLength - resolvedEllipsis.length;
  const slicedText = originalText.slice(0, sliceLength);
  const visibleText = wordWrap ? trimToWordBoundary(slicedText) || slicedText : slicedText;

  return {
    text: `${visibleText}${resolvedEllipsis}`,
    originalText,
    isTruncated: true,
  };
}
