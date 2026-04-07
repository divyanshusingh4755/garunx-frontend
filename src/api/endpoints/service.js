export const API_ENDPOINTS = {
  CREATE_SERVICE: "/service",
  GET_ALL_SERVICES: "/service",
  GET_SERVICE_DETAIL: (id, location) => `/service/${id}?location=${location}`,
  UPDATE_SERVICE: (id) => `/service/${id}`,
  DELETE_SERVICE: (id) => `/service/${id}`,
  ADD_SUBSERVICE: (id) => `/service/${id}/subservices`,
  UPDATE_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}`,
  ADD_PRODUCTS_TO_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}/products`,
};
