export const API_ENDPOINTS = {
  CREATE_FAQ: "/faq",
  GET_ALL_FAQS: "/faq",
  UPDATE_FAQ: (id) => `/faq/${id}`,
  UPDATE_FAQ_STATUS: (id) => `/faq/${id}/status`,
  DELETE_FAQ: (id) => `/faq/${id}`, // Just in case
};
