export function isEmptyValue(value: unknown): value is null | undefined | string {
  return value == null || (typeof value === 'string' && value.trim() === '');
}

export function displayValue<T>(value: T, fallback = '-'): T | string {
  return isEmptyValue(value) ? fallback : value;
}

// Placeholders like '-' or a stringified null count as missing inside a composed label.
function isMissingPart(value: unknown) {
  return isEmptyValue(value) || ['-', 'null', 'undefined'].includes(String(value).trim());
}

/** Joins label parts, skipping missing ones: ['Asha', null, 'E12'] → 'Asha - E12'. */
export function joinLabel(parts: unknown[], separator = ' - '): string {
  return parts.filter((part) => !isMissingPart(part)).join(separator);
}

/** 'Asha (E12)', or just 'Asha' when the code is missing. */
export function withCode(label: unknown, code: unknown): string {
  return isMissingPart(code) ? String(label) : `${String(label)} (${String(code)})`;
}
