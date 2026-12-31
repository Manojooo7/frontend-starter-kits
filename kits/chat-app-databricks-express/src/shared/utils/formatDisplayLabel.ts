import { displayValue } from './displayValue.ts';

export function formatDisplayLabel(value: unknown, fallback = '-'): string {
  const displayText = displayValue(value, fallback);

  if (displayText === fallback) return fallback;

  return String(displayText)
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
