export const API_ENDPOINTS = {
  CREATE_PACKAGE: "/package",
  GET_ALL_PACKAGES: "/package",
  UPDATE_PACKAGE: (id) => `/package/${id}`,
  DELETE_PACKAGE: (id) => `/package/${id}`,
  UPDATE_STATUS: (id) => `/package/${id}/status`,
};
