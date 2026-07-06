const BOOKING_ENDPOINTS = {
  GET_ALL_BOOKINGS: "/booking",
  GET_BOOKING_BY_ID: (id) => `/booking/${id}`, // Assuming this exists or will just filter from list if not
};

export default BOOKING_ENDPOINTS;
