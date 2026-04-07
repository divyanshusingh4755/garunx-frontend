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
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_CATEGORIES, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Categories Error:", error);
    toast.error("Failed to fetch categories list");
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
