import assert from 'node:assert/strict';
import { test } from 'vitest';
import { formatDisplayLabel } from './formatDisplayLabel';

test('formats raw status and relation values for display', () => {
  assert.equal(formatDisplayLabel('in_grace'), 'In Grace');
  assert.equal(formatDisplayLabel('non-compliant'), 'Non Compliant');
  assert.equal(formatDisplayLabel('required'), 'Required');
});

test('uses a dash for missing display values', () => {
  assert.equal(formatDisplayLabel(null), '-');
  assert.equal(formatDisplayLabel('   '), '-');
});
