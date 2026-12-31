import assert from 'node:assert/strict';
import { test } from 'vitest';
import { joinLabel, withCode } from './displayValue';

test('appends the code only when it exists', () => {
  assert.equal(withCode('Asha', 'E12'), 'Asha (E12)');
  assert.equal(withCode('Asha', null), 'Asha');
  assert.equal(withCode('Asha', ''), 'Asha');
  assert.equal(withCode('Asha', 'null'), 'Asha');
});

test('joins label parts, skipping missing ones', () => {
  assert.equal(joinLabel(['Asha', 'RM']), 'Asha - RM');
  assert.equal(joinLabel(['Asha', undefined, 'E12']), 'Asha - E12');
  assert.equal(joinLabel(['Asha', '-']), 'Asha');
});
