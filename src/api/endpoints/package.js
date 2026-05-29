export const API_ENDPOINTS = {
  CREATE_PACKAGE: "/package",
  GET_ALL_PACKAGES: "/package",
  GET_PACKAGE_DETAIL: (id) => `/package/${id}`,
  UPDATE_PACKAGE: (id) => `/package/${id}`,
  DELETE_PACKAGE: (id) => `/package/${id}`,
  UPDATE_STATUS: (id) => `/package/${id}/status`,
  ADD_PACKAGE_LOCATIONS: (id) => `/package/${id}/locations`,
  ADD_PACKAGE_TIERS: (id) => `/package/${id}/tiers`,
};
