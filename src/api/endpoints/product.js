export const API_ENDPOINTS = {
  CREATE_PRODUCT: "/component/",
  GET_ALL_PRODUCTS: "/component",
  GET_SINGLE_PRODUCT: (id) => `/component/${id}`,
  GET_PRODUCT_DETAILS: (id, location) => `/component/${id}/details?location=${location}`,
  GET_BY_LOCATION: (location) => `/component/by-location?location=${location}`,
  UPDATE_PRODUCT: (id) => `/component/${id}`,
  DELETE_PRODUCT: (id) => `/component/${id}`,
  UPDATE_PRODUCT_STATUS: (id) => `/component/${id}/status`,
  DELETE_VARIANT: (productId, variantId) => `/component/${productId}/variants/${variantId}`,
  ADD_VARIANT: (id) => `/component/${id}/variants`,
  CREATE_COMPONENT_ITEM: "/component-item",
  GET_COMPONENT_ITEMS: (compId) => `/component-item?componentId=${compId}`,
};
