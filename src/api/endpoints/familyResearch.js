const BASE_PATH = "/family-tree/research-requests";

const FAMILY_RESEARCH_ENDPOINTS = {
  GET_PRICING: `${BASE_PATH}/admin/pricing`,
  UPDATE_PRICING: `${BASE_PATH}/admin/pricing`,
  GET_ALL_REQUESTS: `${BASE_PATH}/admin/requests`,
  GET_REQUEST_BY_ID: (requestId) => `${BASE_PATH}/admin/requests/${requestId}`,
  COMPLETE_REQUEST: (requestId) => `${BASE_PATH}/admin/requests/${requestId}/complete`,
  CANCEL_REQUEST: (requestId) => `${BASE_PATH}/admin/requests/${requestId}/cancel`,
  PROCESS_REFUND: (requestId) => `${BASE_PATH}/admin/requests/${requestId}/refund`,
  ADD_FAMILY_MEMBER: (treeOwnerId) => `/family-tree/users/${treeOwnerId}/add-member`,
};

export default FAMILY_RESEARCH_ENDPOINTS;
