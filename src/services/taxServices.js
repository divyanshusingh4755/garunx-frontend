import axiosInstance from "../api/axiosInstance";
import { TAX_ENDPOINTS } from "../api/endpoints/tax";
import toast from "react-hot-toast";

// Fetch all taxes
export const fetchAllTaxes = async (params = {}) => {
  try {
    const response = await axiosInstance.get(TAX_ENDPOINTS.GET_ALL_TAXES, {
      params,
    });
    // Extract array from standard response format
    const result = response.data?.data || response.data || [];
    return Array.isArray(result) ? result : [];
  } catch (error) {
    console.error("Fetch Taxes Error:", error);
    throw error;
  }
};

// Create a new tax profile
export const createTax = async (taxData) => {
  const tid = toast.loading("Creating tax profile...");
  try {
    const response = await axiosInstance.post(
      TAX_ENDPOINTS.CREATE_TAX,
      taxData
    );
    toast.success("Tax profile created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg =
      error.response?.data?.message || "Failed to create tax profile";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// Update an existing tax profile
export const updateTax = async (id, data) => {
  const tid = toast.loading("Updating tax profile...");
  try {
    const { _id, __v, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = data;
    const response = await axiosInstance.patch(
      TAX_ENDPOINTS.UPDATE_TAX(id),
      rest
    );
    toast.success("Tax profile updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg =
      error.response?.data?.message || "Failed to update tax profile";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// Toggle status (Active/Deactive)
export const toggleTaxStatus = async ({ id, isActive }) => {
  const tid = toast.loading("Updating status...");
  try {
    const response = await axiosInstance.patch(
      TAX_ENDPOINTS.TOGGLE_STATUS(id),
      { isActive }
    );
    toast.success("Status updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg =
      error.response?.data?.message || "Failed to update status";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// Listing-only API preserving pagination metadata.
export const fetchTaxPage = async (params = {}) => (await axiosInstance.get(TAX_ENDPOINTS.GET_ALL_TAXES, { params })).data;
