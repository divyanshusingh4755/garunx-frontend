import axiosInstance from "../api/axiosInstance";
import BOOKING_ENDPOINTS from "../api/endpoints/booking";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

export const fetchBookings = async (params = {}) => {
  try {
    const {
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
      searchTerm,
      status,
      paymentStatus,
    } = params;

    // Build query string
    let queryString = `?page=${page}&limit=${Math.min(100, Math.max(1, Number.isInteger(+limit) ? +limit : 10))}&sortBy=${sortBy}&sortOrder=${sortOrder}`;

    if (paymentStatus) {
      queryString += `&paymentStatus=${encodeURIComponent(paymentStatus)}`;
    }

    if (searchTerm) {
      queryString += `&searchTerm=${encodeURIComponent(searchTerm)}`;
    }

    if (params.userId) {
      queryString += `&userId=${params.userId}`;
    }

    if (params.agentId) {
      queryString += `&agentId=${params.agentId}`;
    }

    if (params.coordinatorId) {
      queryString += `&coordinatorId=${params.coordinatorId}&coordinator=${params.coordinatorId}`;
    }

    if (status !== undefined) {
      queryString += `&status=${status}`;
    }

    const response = await axiosInstance.get(`${BOOKING_ENDPOINTS.GET_ALL_BOOKINGS}${queryString}`);

    return response.data;
  } catch (error) {
    console.error("Error fetching bookings:", error);
    toast.error(handleError(error, "Failed to fetch bookings"));
    throw error;
  }
};

// Require the documented envelope; missing routes must never look like empty success.
const unwrap = ({ data }) => {
  if (data?.success !== true || data.data == null)
    throw new Error(data?.message || "Invalid booking API response");
  return data.data;
};
export const bookingError = (error) =>
  error?.response?.status === 404
    ? "This booking endpoint or record is not available on the connected backend (404)."
    : handleError(error || {}, "Booking request failed");
export const getBookingDetail = async (id) =>
  unwrap(await axiosInstance.get(BOOKING_ENDPOINTS.GET_BOOKING_BY_ID(id)));
// Detail DTO omits lifecycleReview and paymentExpiresAt. The exact-reference
// list returns both. Never substitute an unrelated row or downgrade a 403.
export const getBookingSupplement = async (id, reference) => {
  const rows = unwrap(
    await axiosInstance.get(BOOKING_ENDPOINTS.GET_ALL_BOOKINGS, {
      params: { bookingReference: reference, page: 1, limit: 100 },
    }),
  );
  const row = Array.isArray(rows) && rows.find((r) => String(r._id || r.bookingId) === String(id));
  if (!row) throw new Error("Exact booking record could not be verified");
  return row;
};
export const getBookingReview = async (page = 1, limit = 20) =>
  unwrap(await axiosInstance.get(BOOKING_ENDPOINTS.REVIEW, { params: { page, limit } }));
export const getReviewHistory = async (id) =>
  unwrap(await axiosInstance.get(BOOKING_ENDPOINTS.REVIEW_HISTORY(id)));
export const getBookingInvoice = async (id) =>
  unwrap(await axiosInstance.get(BOOKING_ENDPOINTS.INVOICE(id)));
export const getSelectionConfig = async () =>
  unwrap(await axiosInstance.get(BOOKING_ENDPOINTS.CONFIG));
export const saveSelectionConfig = async (payload) =>
  unwrap(await axiosInstance.put(BOOKING_ENDPOINTS.CONFIG, payload));
export async function submitBookingAction(id, kind, payload, key) {
  const options = key ? { headers: { "Idempotency-Key": key } } : {};
  const url = {
    reassign: BOOKING_ENDPOINTS.ADMIN_REASSIGN,
    status: BOOKING_ENDPOINTS.STATUS,
    refund: BOOKING_ENDPOINTS.REFUND,
    review: BOOKING_ENDPOINTS.REVIEW_RESOLVE,
    finance: BOOKING_ENDPOINTS.REVIEW_FINANCE,
  }[kind]?.(id);
  if (!url) throw new Error("Unsupported booking action");
  const response = await (kind === "status"
    ? axiosInstance.patch(url, payload, options)
    : axiosInstance.post(url, payload, options));
  return unwrap(response);
}
