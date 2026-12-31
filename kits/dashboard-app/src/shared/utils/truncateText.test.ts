import assert from 'node:assert/strict';
import { test } from 'vitest';
import { truncateText } from './truncateText';

test('short text is unchanged', () => {
  assert.deepEqual(truncateText('ACME'), {
    text: 'ACME',
    originalText: 'ACME',
    isTruncated: false,
  });
});

test('long text truncates with maxLength including ellipsis', () => {
  assert.deepEqual(truncateText('Mutual Fund Distribution', { maxLength: 10 }), {
    text: 'Mutual ...',
    originalText: 'Mutual Fund Distribution',
    isTruncated: true,
  });
});

test('custom ellipsis is respected', () => {
  assert.equal(
    truncateText('Investment Adviser', { maxLength: 12, ellipsis: ' [more]' }).text,
    'Inves [more]',
  );
});

test('wordWrap avoids cutting a word where possible', () => {
  assert.equal(
    truncateText('This is a certificate description', { maxLength: 22, wordWrap: true }).text,
    'This is a...',
  );
});

test('null and undefined are safe', () => {
  assert.equal(truncateText(null, { maxLength: 5 }).text, '');
  assert.equal(truncateText(undefined, { maxLength: 5 }).text, '');
});

test('invalid maxLength does not truncate', () => {
  assert.equal(truncateText('Certificate', { maxLength: 0 }).text, 'Certificate');
  assert.equal(truncateText('Certificate', { maxLength: -1 }).text, 'Certificate');
  assert.equal(truncateText('Certificate', { maxLength: 'bad' }).text, 'Certificate');
});

test('numeric maxLength strings are accepted', () => {
  assert.equal(truncateText('Certificate', { maxLength: '6' }).text, 'Cer...');
});

test('ellipsis longer than maxLength is clipped predictably', () => {
  assert.equal(truncateText('Certificate', { maxLength: 3, ellipsis: ' [more]' }).text, ' [m');
});

test('non-string values are converted to strings', () => {
  assert.equal(truncateText(123456, { maxLength: 4 }).text, '1...');
  assert.equal(truncateText(false, { maxLength: 4 }).text, 'f...');
});
