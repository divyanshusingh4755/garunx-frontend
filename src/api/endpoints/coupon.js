export const API_ENDPOINTS = {
  CREATE_COUPON: "/coupon",
  GET_ALL_COUPONS: "/coupon",
  UPDATE_COUPON: (id) => `/coupon/${id}`,
  UPDATE_COUPON_STATUS: (id) => `/coupon/${id}/status`,
  DELETE_COUPON: (id) => `/coupon/${id}`,
};
