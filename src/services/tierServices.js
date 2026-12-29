import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/tier";
import { toast } from "react-hot-toast";
import { collectPages } from "../pages/listingBatch.mjs";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Tier
export const createTier = async (tierData) => {
  const tid = toast.loading("Creating new tier...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_TIER,
      tierData,
    );
    toast.success("Tier created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create tier"), { id: tid });
    throw error;
  }
};

// 2. Get All Tiers
export const fetchTiers = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_TIERS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Tiers Error:", error);
    throw error;
  }
};

// Fetch every active tier for catalogue selection.
export const fetchAllTiersForSelection = async () => {
  return collectPages(
    fetchTiers,
    {
      sortBy: "createdAt",
      sortOrder: "asc",
    }
  );
};

// 3. Update Tier
export const updateTier = async (id, data) => {
  const tid = toast.loading("Updating tier details...");
  try {
    const { _id, __v, createdAt: _createdAt, updatedAt: _updatedAt, ...restOfData } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_TIER(id),
      restOfData,
    );
    toast.success("Tier updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Toggle Tier Status
export const toggleTierStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating tier..." : "Deactivating tier...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_TIER_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `Tier ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update tier status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 5. Delete Tier
export const removeTier = async (id) => {
  const tid = toast.loading("Removing tier...");
  try {
    const response = await axiosInstance.delete(API_ENDPOINTS.DELETE_TIER(id));
    toast.success("Tier removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete tier");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const updateTierStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking
    ? toast.loading("Checking impact...")
    : toast.loading("Updating tier status...");

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_TIER_STATUS(id),
      payload,
    );

    if (response.data && response.data.success === false) {
      throw new Error(response.data.message || "Failed to update tier status");
    }

    if (isChecking) {
      toast.dismiss(tid);
    } else {
      toast.success("Tier status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update tier status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const fetchTierById = async (id) => {
  const { data } = await axiosInstance.get(API_ENDPOINTS.GET_TIER_BY_ID(id));
  if (data?.success !== true || !data.data) throw new Error(data?.message || "Tier not found");
  return data.data;
};
