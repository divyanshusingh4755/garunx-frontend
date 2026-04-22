import axiosInstance from "../api/axiosInstance";
import USER_ENDPOINTS from "../api/endpoints/users";
import { toast } from "react-hot-toast";

// Helper for clean error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Fetch All Users
export const fetchUsers = async (params) => {
  try {
    const response = await axiosInstance.get(USER_ENDPOINTS.GET_ALL_USERS, {
      params,
    });
    return response.data;
  } catch (error) {
    // toast.error(handleError(error, "Failed to load users list")); // Removed redundant toast
    throw error;
  }
};

// 2. Get User By ID
export const getUserById = async (userId) => {
  try {
    const response = await axiosInstance.get(
      `${USER_ENDPOINTS.GET_USER_BY_ID}/${userId}`,
    );
    return response.data;
  } catch (error) {
    // toast.error(handleError(error, "Could not fetch user details")); // Removed redundant toast
    throw error;
  }
};

export const deactivateUser = async (id, currentStatus) => {
  const newStatus = !currentStatus; // Toggle logic
  const tid = toast.loading(
    newStatus ? "Activating user..." : "Deactivating user...",
  );

  try {
    // Body mein {"status": true/false} bhej rahe hain
    const response = await axiosInstance.patch(`/auth/deactivate-user/${id}`, {
      status: newStatus,
    });

    toast.success(
      `User ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update user status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const verifyUserDocuments = async (payload) => {
  const loadingMsg =
    payload.status === "APPROVED"
      ? "Approving documents..."
      : "Rejecting documents...";

  // Axios request ko seedha toast.promise mein wrap karo
  const response = await toast.promise(
    axiosInstance.patch("/auth/verify-documents", payload),
    {
      loading: loadingMsg,
      success: (res) =>
        res.data?.message || `Documents ${payload.status.toLowerCase()}!`,
      error: (err) => handleError(err, "Verification failed"),
    },
  );

  // Bina try/catch ke seedha data return karo.
  // Agar request fail hogi, toast.promise khud error throw karega
  // aur React Query ka onError trigger ho jayega.
  return response.data;
};
