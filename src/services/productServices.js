import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/product";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Product
export const createProduct = async (productData) => {
  const tid = toast.loading("Creating new product...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_PRODUCT,
      productData,
    );
    toast.success("Product created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    // handleError aapka custom function hona chahiye, warna direct error message use karein
    const errorMsg =
      error.response?.data?.message || "Failed to create product";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// 2. Get All Products
export const fetchProducts = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_PRODUCTS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Products Error:", error);
    throw error;
  }
};

// 2.1 Get Products by Location
export const fetchProductsByLocation = async (location) => {
  try {
    const normalizedLoc = String(location).toLowerCase();
    const response = await axiosInstance.get(API_ENDPOINTS.GET_BY_LOCATION(normalizedLoc));
    return response.data;
  } catch (error) {
    console.error("Fetch Products By Location Error:", error);
    throw error;
  }
};

// 2.2 Get Single Product by ID
export const fetchSingleProduct = async (id) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SINGLE_PRODUCT(id));
    return response.data;
  } catch (error) {
    console.error("Fetch Single Product Error:", error);
    throw error;
  }
};

// 2.3 Get Product Details by Location (Filtered Variants)
export const fetchProductDetailsByLocation = async (id, location) => {
  try {
    const normalizedLoc = String(location).toLowerCase();
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PRODUCT_DETAILS(id, normalizedLoc));
    return response.data;
  } catch (error) {
    console.error("Fetch Product Details By Location Error:", error);
    throw error;
  }
};

// 3. Update Product
export const updateProduct = async (id, data) => {
  const tid = toast.loading("Updating product details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_PRODUCT(id),
      restOfData,
    );
    toast.success("Product updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Delete Product
export const removeProduct = async (id) => {
  const tid = toast.loading("Removing product...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_PRODUCT(id),
    );
    toast.success("Product removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to delete product"), { id: tid });
    throw error;
  }
};

// 5. Delete Product Variant
export const removeProductVariant = async (productId, variantId) => {
  const tid = toast.loading("Removing variant...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_VARIANT(productId, variantId),
    );
    toast.success("Variant removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove variant"), { id: tid });
    throw error;
  }
};

// 6. Add Product Variant
export const addProductVariant = async (productId, variantData) => {
  const tid = toast.loading("Adding variant...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.ADD_VARIANT(productId),
      variantData,
    );
    toast.success("Variant added successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add variant"), { id: tid });
    throw error;
  }
};

// 7. Toggle Product Status (Active/Inactive)
export const toggleProductStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating product..." : "Deactivating product...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_PRODUCT_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `Product ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update product status");
    toast.error(msg, { id: tid });
    throw error;
  }
};
