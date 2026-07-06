export const POLICY_ENDPOINTS = {
  CREATE_POLICY: "/policy",
  GET_ALL_POLICIES: "/policy",
  UPDATE_POLICY: (id) => `/policy/${id}`,
  DELETE_POLICY: (id) => `/policy/${id}`,
  UPDATE_POLICY_STATUS: (id) => `/policy/${id}/status`,
};
