export const API_ENDPOINTS = {
  CREATE_TIER: "/tier",
  GET_ALL_TIERS: "/tier",
  UPDATE_TIER: (id) => `/tier/${id}`,
  UPDATE_TIER_STATUS: (id) => `/tier/${id}/status`,
  DELETE_TIER: (id) => `/tier/${id}`,
};
