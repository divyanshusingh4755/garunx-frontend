import axiosInstance from "../api/axiosInstance";
import { BANNER_ENDPOINTS } from "../api/endpoints/banner";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

export const createBanner = async (bannerData) => {
  const tid = toast.loading("Creating new banner...");
  try {
    const response = await axiosInstance.post(
      BANNER_ENDPOINTS.CREATE_BANNER,
      bannerData
    );
    toast.success("Banner created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create banner"), { id: tid });
    throw error;
  }
};

export const fetchBanners = async (params = {}, admin = false) => {
  try {
    const response = await axiosInstance.get(admin ? "/banner/admin" : BANNER_ENDPOINTS.GET_ALL_BANNERS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Banners Error:", error);
    throw error;
  }
};

export const updateBanner = async (id, data) => {
  const tid = toast.loading("Updating banner...");
  try {
    const { _id, __v, createdAt: _createdAt, updatedAt: _updatedAt, ...restOfData } = data;
    const response = await axiosInstance.put(
      BANNER_ENDPOINTS.UPDATE_BANNER(id),
      restOfData
    );
    toast.success("Banner updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

export const toggleBannerStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating banner..." : "Deactivating banner..."
  );

  try {
    const response = await axiosInstance.patch(
      BANNER_ENDPOINTS.UPDATE_BANNER_STATUS(id),
      { isActive: newStatus }
    );

    toast.success(
      `Banner ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid }
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update banner status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const removeBanner = async (id) => {
  const tid = toast.loading("Removing banner...");
  try {
    const response = await axiosInstance.delete(BANNER_ENDPOINTS.DELETE_BANNER(id));
    toast.success("Banner removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete banner");
    toast.error(msg, { id: tid });
    throw error;
  }
};
