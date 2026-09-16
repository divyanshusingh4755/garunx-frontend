const API_ENDPOINTS = {
  GET_ALL_QUERIES: "/queries/admin",
  GET_QUERY_DETAILS: (id) => `/queries/admin/${id}`,
  ADMIN_REPLY: (id) => `/queries/${id}/admin-reply`,
};

export default API_ENDPOINTS;
