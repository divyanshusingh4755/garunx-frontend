export const API_ENDPOINTS = {
  CREATE_CATEGORY: "/category/",
  GET_ALL_CATEGORIES: "/category",
  UPDATE_CATEGORY: (id) => `/category/${id}`,
  DELETE_CATEGORY: (id) => `/category/${id}`,
  UPDATE_CATEGORY_STATUS: (id) => `/category/${id}/status`,
};
