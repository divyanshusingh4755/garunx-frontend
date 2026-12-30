// For endpoints that paginate but do not implement search/sort.
export async function collectListing(fetchPage, params = {}) {
  const first = await fetchPage({ ...params, page: 1, limit: 100 });
  if (Array.isArray(first)) return first;
  const rows = [...(first.data || [])];
  const pages = first.pagination?.totalPages ?? first.totalPages ?? 1;
  for (let page = 2; page <= pages; page++) {
    const next = await fetchPage({ ...params, page, limit: 100 });
    rows.push(...(next.data || []));
  }
  return rows;
}
export function searchSortListing(rows, search, fields, sort) {
  const term = String(search || "")
    .trim()
    .toLowerCase();
  const filtered = rows.filter(
    (row) =>
      !term ||
      fields.some((key) =>
        String(row[key] ?? "")
          .toLowerCase()
          .includes(term),
      ),
  );
  return filtered.sort(
    (a, b) =>
      String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), undefined, {
        numeric: true,
      }) * (sort.direction === "asc" ? 1 : -1),
  );
}
