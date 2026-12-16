export const USERS_PAGE_SIZE = 10;
export const emptyFilters = () => ({ search: "", phoneNumber: "" });

export function userId(row) {
  const id = row?._id?.$oid || row?._id || row?.id;
  return typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? id : null;
}

export function normalizeFilters(filters) {
  return { search: (filters.search || "").trim(), phoneNumber: (filters.phoneNumber || "").trim() };
}

export function buildUserListParams({ page, status, filters, sort }) {
  return {
    page, limit: USERS_PAGE_SIZE, role: "USER",
    search: normalizeFilters(filters).search || undefined,
    sortBy: sort.key,
    // Current backend always applies createdAt DESC; do not claim oldest-first.
    sortOrder: sort.key === "createdAt" ? "desc" : sort.direction,
    isActive: status === "Active" ? true : status === "Inactive" ? false : undefined,
  };
}

export function readUserPage(response) {
  const p = response?.pagination;
  if (response?.success !== true || !Array.isArray(response.data) ||
    !Number.isInteger(p?.total) || p.total < 0 ||
    !Number.isInteger(p.page) || p.page < 1 ||
    !Number.isInteger(p.pages) || p.pages < 0) {
    throw new Error(response?.message || "Invalid users response");
  }
  return { users: response.data, total: p.total, page: p.page, pages: Math.max(1, p.pages) };
}

// The dedicated identifier endpoint returns one exact USER match, rather than
// relying on the unsupported phoneNumber list parameter or the text index.
export async function loadUserPage(options, { fetchUsers, lookupPhone }) {
  const filters = normalizeFilters(options.filters);
  if (filters.phoneNumber) {
    let response;
    try {
      response = await lookupPhone(filters.phoneNumber);
    } catch (error) {
      if (error?.response?.status === 404) return { users: [], total: 0, page: 1, pages: 1 };
      throw error;
    }
    if (response?.success !== true || !response.data || response.data.role !== "USER") {
      throw new Error(response?.message || "Invalid phone lookup response");
    }
    const row = response.data;
    const term = filters.search.toLowerCase();
    const searchable = [row.fullName, row.email, row.phoneNumber, row.userReference];
    const matches = row.phoneNumber === filters.phoneNumber &&
      (options.status === "All" || row.isActive === (options.status === "Active")) &&
      (!term || searchable.some(value => typeof value === "string" && value.toLowerCase().includes(term)));
    return { users: matches ? [row] : [], total: matches ? 1 : 0, page: 1, pages: 1 };
  }
  const params = buildUserListParams(options);
  const first = readUserPage(await fetchUsers(params));
  // A status change or concurrent deletion can remove the last page.
  if (first.page > first.pages) {
    return readUserPage(await fetchUsers({ ...params, page: first.pages }));
  }
  return first;
}

export function pageUserIds(rows) {
  return [...new Set(rows.map(userId).filter(Boolean))];
}

export function selectedPageIds(rows, selectedIds) {
  return pageUserIds(rows).filter(id => selectedIds.includes(id));
}

export function exportUserIds(rows, selectedIds) {
  const selected = selectedPageIds(rows, selectedIds);
  return selected.length ? selected : pageUserIds(rows);
}
