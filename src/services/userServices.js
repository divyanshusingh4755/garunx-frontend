import axiosInstance from "../api/axiosInstance";
import USER_ENDPOINTS from "../api/endpoints/users";

export const fetchUsers = async (params) => {
  console.log("📡 fetchUsers function called with params:", params);
  try {
    const response = await axiosInstance.get(USER_ENDPOINTS.GET_ALL_USERS, {
      params,
    });
    console.log("✅ API Raw Response:", response);
    return response.data;
  } catch (error) {
    console.error("❌ API Error Detail:", {
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });
    throw error;
  }
};

export const getUserById = async (userId) => {
  console.log("📡 Fetching detail for ID:", userId);
  try {
    const response = await axiosInstance.get(
      `${USER_ENDPOINTS.GET_USER_BY_ID}/${userId}`,
    );

    console.log("✅ User Detail Raw Response:", response.data);
    return response.data;
  } catch (error) {
    console.error(
      "❌ Get User Detail Error:",
      error.response?.data || error.message,
    );
    throw error;
  }
};
