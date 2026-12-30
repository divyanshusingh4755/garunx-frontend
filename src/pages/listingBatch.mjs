// Collect all pages only for listings whose UI filters require client-side processing.
export async function collectPages(fetchPage, params = {}) {
  const read = (response) => {
    if (Array.isArray(response)) return { rows: response, pages: 1 };
    const body = response?.data && !Array.isArray(response.data) ? response.data : response;
    const rows = body?.data ?? body?.templates;
    if (!Array.isArray(rows)) throw new Error("Unexpected listing response");
    return { rows, pages: body.pagination?.totalPages ?? body.totalPages ?? 1 };
  };
  const first = read(await fetchPage({ ...params, page: 1, limit: 100 }));
  const rows = [...first.rows];
  for (let page = 2; page <= first.pages; page++)
    rows.push(...read(await fetchPage({ ...params, page, limit: 100 })).rows);
  return rows;
}
export function sortRows(rows, sort, getValue = (row, key) => row[key]) {
  return [...rows].sort(
    (a, b) =>
      String(getValue(a, sort.key) ?? "").localeCompare(
        String(getValue(b, sort.key) ?? ""),
        undefined,
        { numeric: true },
      ) * (sort.direction === "asc" ? 1 : -1),
  );
}
export function matchesSearch(row, term, fields) {
  const needle = String(term ?? "")
    .trim()
    .toLowerCase();
  return (
    !needle ||
    fields.some((field) =>
      String(field.split(".").reduce((v, k) => v?.[k], row) ?? "")
        .toLowerCase()
        .includes(needle),
    )
  );
}
