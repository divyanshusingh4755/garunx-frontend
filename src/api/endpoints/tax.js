export const TAX_ENDPOINTS = {
  GET_ALL_TAXES: "/tax",
  CREATE_TAX: "/tax",
  UPDATE_TAX: (id) => `/tax/${id}`,
  TOGGLE_STATUS: (id) => `/tax/${id}/status`,
};
