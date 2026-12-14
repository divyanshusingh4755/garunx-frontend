import axiosInstance from "../api/axiosInstance";

export const fetchAllPermissions = async (params) => {
  const response = await axiosInstance.get("/rbac/permissions", { params });
  return response.data;
};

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
  const response = await axiosInstance.get('/rbac/roles', { params });
  return response.data;
};

// Get role by ID
export const getRoleById = async (id) => {
  const response = await axiosInstance.get(`/rbac/roles/${id}`);
  return response.data;
};

// Create a new role
export const createRole = async (payload) => {
  const response = await axiosInstance.post('/rbac/roles', payload);
  return response.data;
};

// Update an existing role
export const updateRole = async ({ id, payload }) => {
  const response = await axiosInstance.patch(`/rbac/roles/${id}`, payload);
  return response.data;
};

// Assign permissions to a role
export const assignPermissionsToRole = async ({ id, permissions }) => {
  const response = await axiosInstance.put(`/rbac/roles/${id}/permissions`, { permissions });
  return response.data;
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
