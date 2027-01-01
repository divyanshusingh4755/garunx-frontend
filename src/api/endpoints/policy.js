export const POLICY_ENDPOINTS = {
  CREATE_POLICY: "/policy",
  GET_ALL_POLICIES: "/policy",
  GET_BY_TYPE: (type) => `/policy/${type}`,
  UPDATE_POLICY: (id) => `/policy/${id}`,
  REVIEW_POLICY: (id) => `/policy/${id}/review`,
  UPDATE_POLICY_STATUS: (id) => `/policy/${id}/status`,
};
