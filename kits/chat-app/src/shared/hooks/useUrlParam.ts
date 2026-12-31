import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

/**
 * Returns `update(changes, { exclusive })` that merges `changes` into the query string.
 * Empty values (`''`, null, undefined) remove the key; `exclusive` drops every other key.
 * Writes replace the history entry so typing and clicking don't flood the back button.
 */
type ParamValue = string | number | boolean | null | undefined;
export type ParamChanges = Record<string, ParamValue>;

export function useUpdateUrlParams() {
  const [, setSearchParams] = useSearchParams();
  const { state } = useLocation();

  return useCallback(
    (changes: ParamChanges, { exclusive = false }: { exclusive?: boolean } = {}) => {
      // read the live URL, not the render snapshot, so several writes in one tick don't overwrite each other
      const next = new URLSearchParams(exclusive ? '' : window.location.search);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') next.delete(key);
        else next.set(key, String(value));
      });
      // Search, sort, pagination, and filters should not discard contextual route state.
      // Employee detail pages use it to retain their HOD/DM data source across URL updates.
      setSearchParams(next, { replace: true, state });
    },
    [setSearchParams, state],
  );
}

/**
 * useState-like access to one query param. The default value is kept out of the URL.
 * `setValue(value, extraChanges)` writes extra keys in the same update (e.g. `{ page: null }`).
 * Pass `{ exclusive: true }` for tabs so switching clears the previous tab's params,
 * and `values` to fall back to the default when the URL holds anything else.
 */
export function useUrlParam(
  key: string,
  defaultValue = '',
  { exclusive = false, values }: { exclusive?: boolean; values?: string[] } = {},
) {
  const [searchParams] = useSearchParams();
  const update = useUpdateUrlParams();
  const raw = searchParams.get(key) ?? defaultValue;
  const value = !values || values.includes(raw) ? raw : defaultValue;

  const setValue = useCallback(
    (next: string, extraChanges?: ParamChanges) =>
      update({ [key]: next === defaultValue ? null : next, ...extraChanges }, { exclusive }),
    [update, key, defaultValue, exclusive],
  );

  return [value, setValue] as const;
}
