const BOOKING_ENDPOINTS = {
  GET_ALL_BOOKINGS: "/booking",
  GET_BOOKING_BY_ID: (id) => `/booking/${id}`,
  GET_BOOKING_EXECUTION: (id) => `/booking/${id}/execution`,
  EXPORT_BOOKINGS: "/booking/export",
};

export default BOOKING_ENDPOINTS;
