import assert from 'node:assert/strict';
import { test } from 'vitest';

import { getNextPageFromMeta as next } from './pagination';

test('getNextPageFromMeta', () => {
  assert.equal(next({ page: 1, limit: 20, total: 45 }, 1, 20, 20), 2);
  assert.equal(next({ page: 3, limit: 20, total: 45 }, 3, 5, 20), undefined);
  assert.equal(next({ page: 1, limit: 20, total: 20 }, 1, 20, 20), undefined);
  assert.equal(next({ page: 1, limit: 20, total: 0 }, 1, 0, 20), undefined);
  assert.equal(next({}, 1, 20, 20), 2); // no total, full page → maybe more
  assert.equal(next({}, 2, 7, 20), undefined); // no total, short page → done
  assert.equal(next({ page: '2', limit: '10', total: '25' }, 2, 10, 10), 3); // string meta
});
