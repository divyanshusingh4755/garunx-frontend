export const API_ENDPOINTS = {
  GET_WITHDRAWALS: "/withdrawals/admin",
  APPROVE_WITHDRAWAL: (id) => `/withdrawals/admin/${id}/approve`,
  PROCESSING_WITHDRAWAL: (id) => `/withdrawals/admin/${id}/processing`,
  PAID_WITHDRAWAL: (id) => `/withdrawals/admin/${id}/paid`,
  REJECT_WITHDRAWAL: (id) => `/withdrawals/admin/${id}/reject`,
};
