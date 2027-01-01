const BOOKING_ENDPOINTS = {
  GET_ALL_BOOKINGS: "/booking",
  GET_BOOKING_BY_ID: (id) => `/booking/${id}`,
  EXPORT_BOOKINGS: "/booking/export",
  ADMIN_REASSIGN: (id) => `/booking/${id}/assignment/admin-reassign`,
  STATUS: (id) => `/booking/${id}/status`,
  REFUND: (id) => `/booking/${id}/refund`,
  INVOICE: (id) => `/booking/admin/${id}/invoice`,
  CONFIG: "/booking/admin/coordinator-selection-config",
  REVIEW: "/system-health/booking-review",
  REVIEW_HISTORY: (id) => `/system-health/booking-review/${id}/history`,
  REVIEW_RESOLVE: (id) => `/system-health/booking-review/${id}/resolve`,
  REVIEW_FINANCE: (id) => `/system-health/booking-review/${id}/finance`,
};
export default BOOKING_ENDPOINTS;
