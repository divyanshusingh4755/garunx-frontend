import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/category";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Category
export const createCategory = async (categoryData) => {
  const tid = toast.loading("Creating new category...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_CATEGORY,
      categoryData,
    );
    toast.success("Category created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg = handleError(error, "Failed to create category");
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// 2. Get All Categories
export const fetchCategories = async (params = {}) => {
  try {
    // Ensure isActive is sent as a boolean parameter if it's "Active" or "Inactive"
    const finalParams = { ...params };
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_CATEGORIES, {
      params: finalParams,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Categories Error:", error);
    // toast.error("Failed to fetch categories list"); // Removed redundant toast
    throw error;
  }
};

// 3. Update Category
export const updateCategory = async (id, data) => {
  const tid = toast.loading("Updating category details...");
  try {
    // Remove metadata fields if present
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_CATEGORY(id),
      restOfData,
    );
    toast.success("Category updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Delete Category
export const removeCategory = async (id) => {
  const tid = toast.loading("Removing category...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_CATEGORY(id),
    );
    toast.success("Category removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to delete category"), { id: tid });
    throw error;
  }
};

// 5. Toggle Category Status (Active/Inactive)
export const toggleCategoryStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating category..." : "Deactivating category...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CATEGORY_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `Category ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update category status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const updateCategoryStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking 
    ? toast.loading("Checking impact...") 
    : toast.loading("Updating category status...");

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CATEGORY_STATUS(id),
      payload,
    );

    if (isChecking) {
       toast.dismiss(tid);
    } else {
      toast.success("Category status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update category status");
    toast.error(msg, { id: tid });
    throw error;
  }
};
