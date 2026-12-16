import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/coupon";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Coupon
export const createCoupon = async (couponData) => {
  const tid = toast.loading("Creating new coupon...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_COUPON,
      couponData,
    );
    toast.success("Coupon created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create coupon"), { id: tid });
    throw error;
  }
};

// 2. Get All Coupons
export const fetchCoupons = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_COUPONS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Coupons Error:", error);
    throw error;
  }
};

// 3. Update Coupon
export const updateCoupon = async (id, data) => {
  const tid = toast.loading("Updating coupon details...");
  try {
    const { _id, __v, createdAt: _createdAt, updatedAt: _updatedAt, ...restOfData } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_COUPON(id),
      restOfData,
    );
    toast.success("Coupon updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Toggle Coupon Status
export const toggleCouponStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating coupon..." : "Deactivating coupon...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_COUPON_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `Coupon ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update coupon status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 5. Delete Coupon
export const removeCoupon = async (id) => {
  const tid = toast.loading("Removing coupon...");
  try {
    const response = await axiosInstance.delete(API_ENDPOINTS.DELETE_COUPON(id));
    toast.success("Coupon removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete coupon");
    toast.error(msg, { id: tid });
    throw error;
  }
};
