import axiosInstance from "../api/axiosInstance";
import AUTH_ENDPOINTS from "../api/endpoints/auth";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  const msg = error.response?.data?.message || error.message || defaultMsg;
  return msg;
};

export const loginUser = async (identifier, password) => {
  const tid = toast.loading("Logging you in...");
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.LOGIN, {
      identifier,
      password,
      role: "ADMIN",
    });
    toast.success("Welcome back! Login successful.", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Login failed"), { id: tid });
    throw error.response?.data || { message: "Server Error" };
  }
};

export const createAdminUser = async (data) => {
  const tid = toast.loading("Creating admin user...");
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.CREATE_ADMIN, data);
    toast.success("Admin created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create admin"), { id: tid });
    throw error.response?.data || { message: "Server Error" };
  }
};

export const submitAdminApplication = async (data) => {
  const tid = toast.loading("Submitting admin application...");

  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.ADMIN_APPLICATIONS, data);
    toast.success("Application submitted successfully. Please wait for admin approval.", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to submit admin application"), { id: tid });
    throw error.response?.data || { message: "Failed to submit admin application" };
  }
};

export const fetchAdminApplications = async (status = "PENDING") => {
  try {
    const response = await axiosInstance.get(AUTH_ENDPOINTS.ADMIN_APPLICATIONS, { params: { status } });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: handleError(error, "Failed to fetch admin applications") };
  }
};

export const decideAdminApplication = async (applicationId, decision) => {
  try {
    const response = await axiosInstance.patch(AUTH_ENDPOINTS.ADMIN_APPLICATION_DECISION(applicationId), { decision });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: handleError(error, "Failed to process admin application") };
  }
};

export const registerUser = async (data) => {
  const tid = toast.loading("Registering user...");
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.REGISTER, data);
    toast.success("Registration successful!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Registration failed"), { id: tid });
    throw error.response?.data || { message: "Server Error" };
  }
};

export const forgotPassword = async (email) => {
  const tid = toast.loading("Sending OTP to your email...");
  console.log("📡 Sending OTP to:", email);
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.FORGOT_PASSWORD, {
      email,
      role: "ADMIN",
    });
    toast.success("OTP sent successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to send OTP"), { id: tid });
    throw error.response?.data || { message: "Failed to send OTP" };
  }
};

export const verifyOtp = async (data) => {
  const tid = toast.loading("Verifying OTP...");
  try {
    // data = { email: "...", otp: "..." }
    const response = await axiosInstance.post("/auth/verify-otp", data);
    toast.success("OTP verified! You can now reset password.", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Invalid or expired OTP"), { id: tid });
    throw error.response?.data || { message: "Verification failed" };
  }
};

export const resetPassword = async (payload) => {
  const tid = toast.loading("Updating your password...");
  console.log("📡 Saving New Password with OTP...");
  try {
    const response = await axiosInstance.post(
      AUTH_ENDPOINTS.RESET_PASSWORD,
      payload,
    );
    toast.success("Password updated! Please login.", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to reset password"), { id: tid });
    throw error.response?.data || { message: "Failed to reset password" };
  }
};
// 5. Upload Multiple Images
export const uploadMultipleImages = async (files) => {
  const tid = toast.loading("Uploading multiple images...");
  const formData = new FormData();
  // If 'files' is an array-like object (e.g., from an input) or an array
  Array.from(files).forEach((file) => {
    formData.append("images", file);
  });

  try {
    const response = await axiosInstance.post(
      AUTH_ENDPOINTS.UPLOAD_MULTIPLE,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    toast.success("Images uploaded successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Multiple image upload failed"), { id: tid });
    throw error;
  }
};
