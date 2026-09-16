const API_ENDPOINTS = {
  GET_ALL_REVIEWS: "/review/get-all-reviews",
  MODERATE_REVIEW: (id) => `/review/${id}/moderation`,
};

export default API_ENDPOINTS;
