export const API_ENDPOINTS = {
  CREATE_SERVICE: "/service",
  GET_ALL_SERVICES: "/service",
  GET_SERVICE_DETAIL: (id, location) => location ? `/service/${id}?location=${location}` : `/service/${id}`,
  UPDATE_SERVICE: (id) => `/service/${id}`,
  DELETE_SERVICE: (id) => `/service/${id}`,
  ADD_SUBSERVICE: (id) => `/service/${id}/subservices`,
  UPDATE_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}`,
  ADD_PRODUCTS_TO_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}/products`,
  ADD_VARIANTS_TO_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}/variants`,
  REMOVE_SUB_PRODUCT: (id, subId, variantId) => `/service/${id}/subservices/${subId}/variants/${variantId}`,
  UPDATE_SUB_VARIANT: (id, subId, variantId) => `/service/${id}/subservices/${subId}/variants/${variantId}`,
  UPDATE_SERVICE_STATUS: (id) => `/service/${id}/status`,
};
