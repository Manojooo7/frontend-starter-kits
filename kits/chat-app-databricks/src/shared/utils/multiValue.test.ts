import assert from 'node:assert/strict';
import { test } from 'vitest';
import { joinMultiValue, splitMultiValue } from './multiValue';

test('serializes selected filters for API list and export requests', () => {
  assert.equal(joinMultiValue([{ value: '1' }, { value: 2 }, { value: '5' }]), '1,2,5');
});

test('reads selected filter IDs from the URL without duplicates or blanks', () => {
  assert.deepEqual(splitMultiValue('1, 2,,5,2'), ['1', '2', '5']);
});
