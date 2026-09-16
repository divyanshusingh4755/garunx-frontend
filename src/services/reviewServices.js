import axiosInstance from "../api/axiosInstance";
import API_ENDPOINTS from "../api/endpoints/review";

export const fetchAllReviews = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_REVIEWS, { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching reviews:", error);
    throw error;
  }
};

export const moderateReview = async (id, payload) => {
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.MODERATE_REVIEW(id), payload);
    return response.data;
  } catch (error) {
    console.error("Error moderating review:", error);
    throw error;
  }
};
