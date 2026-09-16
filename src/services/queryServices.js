import axiosInstance from "../api/axiosInstance";
import API_ENDPOINTS from "../api/endpoints/query";

export const fetchAllQueries = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_QUERIES, { params });
    return response.data;
  } catch (error) {
    console.error("Error fetching queries:", error);
    throw error;
  }
};

export const fetchQueryDetails = async (id) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_QUERY_DETAILS(id));
    return response.data;
  } catch (error) {
    console.error("Error fetching query details:", error);
    throw error;
  }
};

export const replyToQuery = async (id, payload) => {
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADMIN_REPLY(id), payload);
    return response.data;
  } catch (error) {
    console.error("Error sending admin reply:", error);
    throw error;
  }
};

export const updateQueryStatus = async (id, status, reason = "") => {
  try {
    const response = await axiosInstance.patch(`/queries/${id}/status`, { status, reason });
    return response.data;
  } catch (error) {
    console.error("Error updating query status:", error);
    throw error;
  }
};

export const updateQueryPriority = async (id, priority, reason = "") => {
  try {
    const response = await axiosInstance.patch(`/queries/${id}/priority`, { priority, reason });
    return response.data;
  } catch (error) {
    console.error("Error updating query priority:", error);
    throw error;
  }
};

export const updateQueryCategory = async (id, category, reason = "") => {
  try {
    const response = await axiosInstance.patch(`/queries/${id}/category`, { category, reason });
    return response.data;
  } catch (error) {
    console.error("Error updating query category:", error);
    throw error;
  }
};

export const assignQuery = async (id, adminId) => {
  try {
    const response = await axiosInstance.patch(`/queries/${id}/assign`, { adminId });
    return response.data;
  } catch (error) {
    console.error("Error assigning query:", error);
    throw error;
  }
};

