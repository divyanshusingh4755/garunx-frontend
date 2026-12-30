export const COORDINATORS_PAGE_SIZE = 17;
export const emptyFilters = () => ({ search: "", phoneNumber: "" });

export function userId(row) {
  const id = row?._id?.$oid || row?._id || row?.id;
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? id : null;
}

export function normalizeFilters(filters) {
  return { search: (filters.search || "").trim(), phoneNumber: (filters.phoneNumber || "").trim() };
}

export function buildCoordinatorListParams({
  page,
  limit = COORDINATORS_PAGE_SIZE,
  status,
  filters,
  sort,
}) {
  return {
    page,
    limit,
    role: "COORDINATOR",
    isComplete: true,
    search: normalizeFilters(filters).search || undefined,
    sortBy: sort.key,
    sortOrder: sort.key === "createdAt" ? "desc" : sort.direction,
    isActive: status === "Active" ? true : status === "Inactive" ? false : undefined,
  };
}

export function readCoordinatorPage(response) {
  const p = response?.pagination;
  if (
    response?.success !== true ||
    !Array.isArray(response.data) ||
    !Number.isInteger(p?.total) ||
    p.total < 0 ||
    !Number.isInteger(p.page) ||
    p.page < 1 ||
    !Number.isInteger(p.pages) ||
    p.pages < 0
  ) {
    throw new Error(response?.message || "Invalid coordinators response");
  }
  return { coordinators: response.data, total: p.total, page: p.page, pages: Math.max(1, p.pages) };
}

// The dedicated identifier endpoint returns one exact COORDINATOR match, rather than
// relying on the unsupported phoneNumber list parameter or the text index.
export async function loadCoordinatorPage(options, { fetchUsers, lookupPhone }) {
  const filters = normalizeFilters(options.filters);
  if (filters.phoneNumber) {
    let response;
    try {
      response = await lookupPhone(filters.phoneNumber);
    } catch (error) {
      if (error?.response?.status === 404) return { coordinators: [], total: 0, page: 1, pages: 1 };
      throw error;
    }
    if (response?.success !== true || !response.data || response.data.role !== "COORDINATOR") {
      throw new Error(response?.message || "Invalid phone lookup response");
    }
    const row = response.data;
    const term = filters.search.toLowerCase();
    const searchable = [row.fullName, row.email, row.phoneNumber, row.userReference];
    const matches =
      row.isComplete === true &&
      row.phoneNumber === filters.phoneNumber &&
      (options.status === "All" || row.isActive === (options.status === "Active")) &&
      (!term ||
        searchable.some(
          (value) => typeof value === "string" && value.toLowerCase().includes(term),
        ));
    return { coordinators: matches ? [row] : [], total: matches ? 1 : 0, page: 1, pages: 1 };
  }
  const params = buildCoordinatorListParams(options);
  const first = readCoordinatorPage(await fetchUsers(params));
  // A status change or concurrent deletion can remove the last page.
  if (first.page > first.pages) {
    return readCoordinatorPage(await fetchUsers({ ...params, page: first.pages }));
  }
  return first;
}

export function pageUserIds(rows) {
  return [...new Set(rows.map(userId).filter(Boolean))];
}

export function selectedPageIds(rows, selectedIds) {
  return pageUserIds(rows).filter((id) => selectedIds.includes(id));
}

export function exportUserIds(rows, selectedIds) {
  const selected = selectedPageIds(rows, selectedIds);
  return selected.length ? selected : pageUserIds(rows);
}
