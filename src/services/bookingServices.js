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
    let queryString = `?page=${page}&limit=${limit}&sortBy=${sortBy}&sortOrder=${sortOrder}`;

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

    const response = await axiosInstance.get(
      `${BOOKING_ENDPOINTS.GET_ALL_BOOKINGS}${queryString}`
    );

    return response.data;
  } catch (error) {
    console.error("Error fetching bookings:", error);
    toast.error(handleError(error, "Failed to fetch bookings"));
    throw error;
  }
};
