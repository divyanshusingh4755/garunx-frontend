export const API_ENDPOINTS = {
  CREATE_TIER: "/tier",
  GET_ALL_TIERS: "/tier",
  GET_TIER_BY_ID: (id) => `/tier/${id}`,
  UPDATE_TIER: (id) => `/tier/${id}`,
  UPDATE_TIER_STATUS: (id) => `/tier/${id}/status`,
  DELETE_TIER: (id) => `/tier/${id}`,
};
