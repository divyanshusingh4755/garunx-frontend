import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/faq";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create FAQ
export const createFAQ = async (faqData) => {
  const tid = toast.loading("Creating new FAQ...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_FAQ,
      faqData,
    );
    toast.success("FAQ created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create FAQ"), { id: tid });
    throw error;
  }
};

// 2. Get All FAQs
export const fetchFAQs = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_FAQS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch FAQs Error:", error);
    throw error;
  }
};

// 3. Update FAQ
export const updateFAQ = async (id, data) => {
  const tid = toast.loading("Updating FAQ...");
  try {
    const {
      _id,
      __v,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      version: _version,
      isActive: _isActive,
      ...restOfData
    } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_FAQ(id),
      restOfData,
    );
    toast.success("FAQ updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Toggle FAQ Status
export const toggleFAQStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating FAQ..." : "Deactivating FAQ...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_FAQ_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `FAQ ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update FAQ status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 5. Delete FAQ
export const removeFAQ = async (id) => {
  const tid = toast.loading("Removing FAQ...");
  try {
    const response = await axiosInstance.delete(API_ENDPOINTS.DELETE_FAQ(id));
    toast.success("FAQ removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete FAQ");
    toast.error(msg, { id: tid });
    throw error;
  }
};
