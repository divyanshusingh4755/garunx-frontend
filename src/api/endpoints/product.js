export const API_ENDPOINTS = {
  CREATE_PRODUCT: "/product/",
  GET_ALL_PRODUCTS: "/product",
  GET_SINGLE_PRODUCT: (id) => `/product/${id}`,
  UPDATE_PRODUCT: (id) => `/product/${id}`,
  DELETE_PRODUCT: (id) => `/product/${id}`,
  DELETE_VARIANT: (productId, variantId) => `/product/${productId}/variants/${variantId}`,
  ADD_VARIANT: (id) => `/product/${id}/variants`,
};
