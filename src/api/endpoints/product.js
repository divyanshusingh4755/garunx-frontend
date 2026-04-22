export const API_ENDPOINTS = {
  CREATE_PRODUCT: "/product/",
  GET_ALL_PRODUCTS: "/product",
  GET_SINGLE_PRODUCT: (id) => `/product/${id}`,
  GET_PRODUCT_DETAILS: (id, location) => `/product/${id}/details?location=${location}`,
  GET_BY_LOCATION: (location) => `/product/by-location?location=${location}`,
  UPDATE_PRODUCT: (id) => `/product/${id}`,
  DELETE_PRODUCT: (id) => `/product/${id}`,
  UPDATE_PRODUCT_STATUS: (id) => `/product/${id}/status`,
  DELETE_VARIANT: (productId, variantId) => `/product/${productId}/variants/${variantId}`,
  ADD_VARIANT: (id) => `/product/${id}/variants`,
};
