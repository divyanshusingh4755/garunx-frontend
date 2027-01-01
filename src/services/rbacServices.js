import axiosInstance from "../api/axiosInstance";

export const fetchAllPermissions = async (params) => {
  const response = await axiosInstance.get("/rbac/permissions", { params });
  return response.data;
};

export async function fetchRolePermissionOptions() {
  const rows = [];
  let pages = 1;
  const seen = new Set();
  for (let page = 1; page <= pages; page++) {
    const result = await fetchAllPermissions({ page, limit: 100 });
    if (
      result?.success !== true ||
      !Array.isArray(result.data) ||
      !Number.isSafeInteger(result.pagination?.totalPages) ||
      result.pagination.totalPages < 0 ||
      result.pagination.totalPages > 1000 ||
      (page > 1 && result.pagination.totalPages !== pages)
    )
      throw new Error("Unable to load the complete permission catalogue.");
    pages = result.pagination.totalPages;
    for (const row of result.data) {
      const id = row._id?.$oid || row._id;
      if (!id || seen.has(id)) throw new Error("Permission catalogue changed. Reopen the form.");
      seen.add(id);
      rows.push(row);
    }
  }
  return rows;
}

export const getPermissionById = async (id) => {
  const response = await axiosInstance.get(`/rbac/permissions/${id}`);
  return response.data;
};

export const createPermission = async (payload) => {
  const response = await axiosInstance.post("/rbac/permissions", payload);
  return response.data;
};

export const updatePermission = async ({ id, payload }) => {
  const response = await axiosInstance.patch(`/rbac/permissions/${id}`, payload);
  return response.data;
};

export const togglePermissionStatus = async ({ id, isActive }) => {
  const response = await axiosInstance.patch(`/rbac/permissions/${id}/status`, { isActive });
  return response.data;
};

// Fetch all roles
export const fetchAllRoles = async (params) => {
  const response = await axiosInstance.get("/rbac/roles", { params });
  return response.data;
};

// Get role by ID
export const getRoleById = async (id) => {
  const response = await axiosInstance.get(`/rbac/roles/${id}`);
  return response.data;
};

// Create a new role
export const createRole = async (payload) => {
  const response = await axiosInstance.post("/rbac/roles", payload);
  return response.data;
};

// Update an existing role
export const updateRole = async ({ id, payload }) => {
  const response = await axiosInstance.patch(`/rbac/roles/${id}`, payload);
  return response.data;
};

// Assign permissions to a role
export const assignPermissionsToRole = async ({ id, permissions, originalPermissions }) => {
  const normalize = (p) => (typeof p === "string" ? p : p?._id?.$oid || p?._id || p?.id);
  const desired = [...new Set(permissions.map(normalize))];
  if (desired.some((p) => !/^[a-f\d]{24}$/i.test(p))) throw new Error("Invalid permission ID.");
  const current = await getRoleById(id);
  if (current?.success !== true || !Array.isArray(current.data?.permissions))
    throw new Error("Unable to confirm current role permissions.");
  const previous = current.data.permissions.map(normalize);
  if (
    originalPermissions &&
    (previous.length !== originalPermissions.length ||
      previous.some((p) => !originalPermissions.includes(p)))
  )
    throw new Error(
      "Role permissions changed since the form was opened. Refresh and reopen the role.",
    );
  const added = desired.filter((p) => !previous.includes(p));
  const removed = previous.filter((p) => !desired.includes(p));
  // The backend has additive POST and individual DELETE, not a replacement PUT.
  // Remove only explicitly deselected permissions, and never send an empty POST.
  try {
    for (const permissionId of removed) {
      const { data } = await axiosInstance.delete(`/rbac/roles/${id}/permissions/${permissionId}`);
      if (data?.success !== true) throw new Error("Permission removal could not be confirmed.");
    }
    if (added.length) {
      const { data } = await axiosInstance.post(`/rbac/roles/${id}/permissions`, {
        permissions: added,
      });
      if (data?.success !== true) throw new Error("Permission assignment could not be confirmed.");
    }
  } catch (error) {
    throw new Error(
      "Role permissions may have been partially updated. Refresh the role before retrying. " +
        (error?.response?.data?.message || error.message),
    );
  }
  return getRoleById(id);
};

// Assign roles to a user
export const assignRolesToUser = async ({ userId, roles }) => {
  const response = await axiosInstance.put(`/rbac/users/${userId}/roles`, { roleIds: roles });
  return response.data;
};

export const fetchUserAccess = async (userId) => {
  const response = await axiosInstance.get(`/rbac/users/${userId}/access`);
  return response.data;
};

export const removeRoleFromUser = async ({ userId, roleId }) => {
  const response = await axiosInstance.delete(`/rbac/users/${userId}/roles/${roleId}`);
  return response.data;
};

export const removeAllRolesFromUser = async (userId) => {
  const response = await axiosInstance.delete(`/rbac/users/${userId}/roles`);
  return response.data;
};
