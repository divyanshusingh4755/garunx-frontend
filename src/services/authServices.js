import axiosInstance from "../api/axiosInstance";
import AUTH_ENDPOINTS from "../api/endpoints/auth";

export const loginUser = async (identifier, password) => {
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.LOGIN, {
      identifier,
      password,
      role: "ADMIN",
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: "Server Error" };
  }
};

export const forgotPassword = async (email) => {
  console.log("📡 API Call Started for Email:", email);
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, {
      email,
      role: "ADMIN",
    });
    console.log("✅ API Response Received:", response.data); // Log 2
    return response.data;
  } catch (error) {
    console.error(
      "❌ API Error in forgotPassword Service:",
      error.response?.data || error.message,
    );
    throw error.response?.data || { message: "Failed to send OTP" };
  }
};
