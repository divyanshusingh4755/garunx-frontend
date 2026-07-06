export const BANNER_ENDPOINTS = {
  CREATE_BANNER: "/banner",
  GET_ALL_BANNERS: "/banner",
  UPDATE_BANNER: (id) => `/banner/${id}`,
  DELETE_BANNER: (id) => `/banner/${id}`,
  UPDATE_BANNER_STATUS: (id) => `/banner/${id}/status`,
};
