/** Every list endpoint returns `meta { page, limit, total }`; when `total` is missing, a full page means there may be more. */
export function getNextPageFromMeta(
  meta: { page?: unknown; limit?: unknown; total?: unknown } | undefined,
  pageCount: number,
  rowCount: number,
  pageSize: number,
): number | undefined {
  const page = Number(meta?.page) || pageCount;
  const limit = Number(meta?.limit) || pageSize;
  const total = Number(meta?.total);

  if (meta?.total !== null && Number.isFinite(total) && total >= 0) {
    return page * limit < total ? page + 1 : undefined;
  }
  return rowCount === limit ? page + 1 : undefined;
}
