export const API_ENDPOINTS = {
  CREATE_SERVICE: "/service",
  GET_ALL_SERVICES: "/service/admin",
  GET_SERVICE_DETAIL: (id, location) =>
    location ? `/service/${id}?location=${location}` : `/service/${id}`,
  UPDATE_SERVICE: (id) => `/service/${id}`,
  DELETE_SERVICE: (id) => `/service/${id}`,
  ADD_SUBSERVICE: (id) => `/service/${id}/subservices`,
  CREATE_SUBSERVICE_GLOBAL: "/sub-services",
  UPDATE_SUBSERVICE_GLOBAL: (id) => `/sub-services/${id}`,
  DELETE_SUBSERVICE_GLOBAL: (id) => `/sub-services/${id}/status`,
  UPDATE_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}`,
  ADD_PRODUCTS_TO_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}/products`,
  ADD_VARIANTS_TO_SUBSERVICE: (id, subId) => `/service/${id}/subservices/${subId}/variants`,
  REMOVE_SUB_PRODUCT: (id, subId, variantId) =>
    `/service/${id}/subservices/${subId}/variants/${variantId}`,
  UPDATE_SUB_VARIANT: (id, subId, variantId) =>
    `/service/${id}/subservices/${subId}/variants/${variantId}`,
  UPDATE_SERVICE_STATUS: (id) => `/service/${id}/status`,
  ADD_LOCATIONS_TO_SERVICE: (id) => `/service/${id}/locations`,
  REMOVE_LOCATION_FROM_SERVICE: (id, locId) => `/service/${id}/locations/${locId}`,
  ADD_TIERS_TO_SERVICE: (id) => `/service/${id}/tiers`,
  REMOVE_TIER_FROM_SERVICE: (id, tierId) => `/service/${id}/tiers/${tierId}`,
  BULK_SERVICE_COMPONENTS: "/service-component/bulk",
  SERVICE_DIAGNOSTICS: (id) => `/service/${id}/diagnostics`,
  GET_SERVICE_COMPONENTS_BY_TIER: (serviceId, tierId) =>
    `/service-component/${serviceId}/${tierId}`,
  SERVICE_FULL: (id) => `/service/admin/${id}/full`,
  BULK_SERVICE_PRICING: "/service-pricing/bulk",
  SERVICE_PRICING_RESOLVE: "/service-pricing/resolve",
};
