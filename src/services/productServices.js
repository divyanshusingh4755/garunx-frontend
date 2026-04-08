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

    // 👈 Fix: Aapka API { success: true, products: [], pagination: {} } bhej raha hai
    // Hum poora response.data bhejenge taaki component mein 'products' aur 'pagination' dono mil jayein
    return response.data;
  } catch (error) {
    console.error("Fetch Products Error:", error);
    toast.error("Failed to fetch products list");
    throw error;
  }
};

// 2.1 Get Single Product by ID (with optional location context)
export const fetchSingleProduct = async (id, location = "") => {
  try {
    const params = location ? { location: String(location).toLowerCase() } : {};
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SINGLE_PRODUCT(id), {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Single Product Error:", error);
    toast.error("Failed to fetch product details");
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
