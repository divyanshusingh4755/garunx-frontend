import axiosInstance from "../api/axiosInstance";
import AUTH_ENDPOINTS from "../api/endpoints/auth";
import { toast } from "react-hot-toast";
import { validResetGrant } from "../utils/adminRecovery.mjs";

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
    const data = response.data;
    if (!data?.success) {
      throw new Error(data?.message || "Login failed");
    }
    if (!data.accessToken || !data.refreshToken || data.user?.role !== "ADMIN") {
      throw new Error("Invalid admin login response. Please try again.");
    }
    toast.success("Welcome back! Login successful.", { id: tid });
    return data;
  } catch (error) {
    const message = handleError(error, "Login failed");
    toast.error(message, { id: tid });
    throw error.response?.data || { message };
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
    if (!response.data?.success) {
      throw new Error(response.data?.message || "Failed to submit admin application");
    }
    toast.success("Application submitted successfully. Please wait for admin approval.", {
      id: tid,
    });
    return response.data;
  } catch (error) {
    const message = handleError(error, "Failed to submit admin application");
    toast.error(message, { id: tid });
    throw error.response?.data || { message };
  }
};

export const fetchAdminApplications = async (params = {}) => {
  try {
    const requestParams = typeof params === "string" ? { status: params } : params;

    const response = await axiosInstance.get(AUTH_ENDPOINTS.ADMIN_APPLICATIONS, {
      params: {
        status: "PENDING",
        ...requestParams,
      },
    });

    return response.data;
  } catch (error) {
    throw (
      error.response?.data || {
        message: handleError(error, "Failed to fetch admin applications"),
      }
    );
  }
};

export const decideAdminApplication = async (applicationId, decision) => {
  try {
    const response = await axiosInstance.patch(
      AUTH_ENDPOINTS.ADMIN_APPLICATION_DECISION(applicationId),
      { decision },
    );
    return response.data;
  } catch (error) {
    throw (
      error.response?.data || { message: handleError(error, "Failed to process admin application") }
    );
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

const requestResetCode = async (endpoint, email) => {
  const tid = toast.loading("Requesting a verification code...");
  try {
    const response = await axiosInstance.post(endpoint, {
      email: email.trim().toLowerCase(),
      role: "ADMIN",
    });
    if (response.data?.success !== true) {
      throw new Error(response.data?.message || "Failed to request a verification code");
    }
    // The backend response must never be used as the user's verification code.
    // Do not propagate any OTP returned by the current backend into UI state.
    toast.success("Verification code request accepted.", { id: tid });
    return { success: true };
  } catch (error) {
    const message = handleError(error, "Failed to request a verification code");
    toast.error(message, { id: tid });
    throw { message };
  }
};

export const forgotPassword = (email) => requestResetCode(AUTH_ENDPOINTS.FORGOT_PASSWORD, email);
export const resendPasswordOtp = (email) => requestResetCode(AUTH_ENDPOINTS.RESEND_OTP, email);

export const verifyOtp = async ({ email, otp }) => {
  const tid = toast.loading("Verifying OTP...");
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.VERIFY_OTP, {
      email: email.trim().toLowerCase(),
      otp,
      role: "ADMIN",
    });
    const result = response.data;
    if (result?.success !== true) {
      throw new Error(result?.message || "Invalid or expired OTP");
    }
    const verified = result.data;
    if (!validResetGrant(verified)) {
      throw new Error("Could not verify an administrator password reset. Please start over.");
    }
    toast.success("OTP verified! You can now reset password.", { id: tid });
    return { success: true, data: { userId: verified.userId, resetToken: verified.resetToken } };
  } catch (error) {
    const message = handleError(error, "Invalid or expired OTP");
    toast.error(message, { id: tid });
    throw { message };
  }
};

export const resetPassword = async ({ userId, newPassword, resetToken }) => {
  const tid = toast.loading("Updating your password...");
  try {
    const response = await axiosInstance.post(AUTH_ENDPOINTS.RESET_PASSWORD, {
      userId,
      newPassword,
      resetToken,
    });
    if (response.data?.success !== true) {
      throw new Error(response.data?.message || "Failed to reset password");
    }
    toast.success("Password updated! Please login.", { id: tid });
    return { success: true };
  } catch (error) {
    const message = handleError(error, "Failed to reset password");
    toast.error(message, { id: tid });
    throw { message };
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
    const response = await axiosInstance.post(AUTH_ENDPOINTS.UPLOAD_MULTIPLE, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    toast.success("Images uploaded successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Multiple image upload failed"), { id: tid });
    throw error;
  }
};
