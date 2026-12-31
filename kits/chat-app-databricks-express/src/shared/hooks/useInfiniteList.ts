import { useCallback, useMemo } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';

import { getNextPageFromMeta } from '@/shared/utils/pagination';

export const DEFAULT_PAGE_SIZE = 20;

/**
 * Paged dropdown options.
 * @param {unknown[]} queryKey   Entity key, e.g. ['org', 'department'].
 * @param {(params) => Promise<object>} fetchPage  Receives `{ ...params, page, limit }`.
 * @param {(page) => object[]} getRows    Pulls the rows out of one response. Must be a stable (module-level) function.
 * @param {(row) => object|null} [toOption] Row → `{ value, label, code? }`. Must be stable. Omit to get the rows as options.
 * @param {boolean} [keepPreviousOptions=false] Keep the current options visible while a new search is loading.
 */
type Page = { meta?: { page?: number; limit?: number; total?: number | null } } & Record<
  string,
  unknown
>;

interface InfiniteListOptions<TRow, TOption> {
  queryKey: readonly unknown[];
  fetchPage: (params: Record<string, unknown>) => Promise<Page>;
  params?: Record<string, unknown>;
  getRows: (page: Page) => TRow[];
  toOption?: (row: TRow) => TOption | null;
  pageSize?: number;
  enabled?: boolean;
  keepPreviousOptions?: boolean;
  staleTime?: number;
}

export function useInfiniteList<TRow, TOption = TRow>({
  queryKey,
  fetchPage,
  params = {},
  getRows,
  toOption,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
  keepPreviousOptions = false,
  staleTime = 5 * 60 * 1000,
}: InfiniteListOptions<TRow, TOption>) {
  const query = useInfiniteQuery({
    queryKey: [...queryKey, 'infinite', params, pageSize],
    queryFn: ({ pageParam }) => fetchPage({ ...params, page: pageParam, limit: pageSize }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) =>
      getNextPageFromMeta(lastPage?.meta, pages.length, getRows(lastPage).length, pageSize),
    enabled,
    // Avoid an empty list flash while the next search result is being fetched.
    placeholderData: keepPreviousOptions ? keepPreviousData : undefined,
    staleTime,
  });

  const rows = useMemo(() => (query.data?.pages ?? []).flatMap(getRows), [query.data, getRows]);
  const options = useMemo(
    () =>
      toOption
        ? rows.map(toOption).filter((option): option is TOption => option != null)
        : (rows as unknown as TOption[]),
    [rows, toOption],
  );

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const fetchMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return {
    rows,
    options,
    hasMore: Boolean(hasNextPage),
    fetchMore,
    isLoading: query.isLoading,
    isFetchingMore: isFetchingNextPage,
    isError: query.isError,
  };
}
