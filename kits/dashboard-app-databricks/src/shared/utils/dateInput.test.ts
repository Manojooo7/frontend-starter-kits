import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  addTrailingDateSeparator,
  dateFromIso,
  normalizeDateInput,
  parseDateInput,
  sanitizeDateInput,
} from './dateInput';

// A pasted date can use digits only or slashes; the field displays one consistent format.
test('normalizes manually entered dates to the displayed format', () => {
  assert.equal(normalizeDateInput('01022026'), '01-02-2026');
  assert.equal(normalizeDateInput('01/02/2026'), '01-02-2026');
  assert.equal(normalizeDateInput('2026-02-01'), '01-02-2026');
  assert.equal(normalizeDateInput('2026/02/01'), '01-02-2026');
  assert.equal(normalizeDateInput('01-0'), '01-0');
});

// A date is accepted only when day, month, and year form a real calendar date.
test('parses only complete real calendar dates', () => {
  assert.equal(parseDateInput('01-02-2026'), '2026-02-01');
  assert.equal(parseDateInput('29-02-2024'), '2024-02-29');
  assert.equal(parseDateInput('29-02-2025'), undefined);
  assert.equal(parseDateInput('01-02-26'), undefined);
});

// Editing the month must not shift a year digit into the month position.
test('preserves later segments while editing a date in the middle', () => {
  assert.equal(sanitizeDateInput('09-1-2024'), '09-1-2024');
  assert.equal(sanitizeDateInput('09-10-2024'), '09-10-2024');
  assert.equal(parseDateInput('09-10-2024'), '2024-10-09');
});

// Hyphens are added while typing normally, but not while deleting or editing in the middle.
test('adds separators only while typing forward at the end of a date', () => {
  assert.equal(addTrailingDateSeparator('09', 'insertText', 2), '09-');
  assert.equal(addTrailingDateSeparator('09-12', 'insertText', 5), '09-12-');
  assert.equal(addTrailingDateSeparator('09-1-2024', 'insertText', 4), '09-1-2024');
  assert.equal(addTrailingDateSeparator('09', 'deleteContentBackward', 2), '09');
});

// An incomplete typed value must not select an unexpected date in the calendar.
test('does not coerce incomplete drafts into selected calendar dates', () => {
  assert.equal(dateFromIso('09-1-2024'), undefined);
  assert.equal(dateFromIso('2024-02-30'), undefined);
});
