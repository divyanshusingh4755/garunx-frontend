import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/product";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Component
export const createComponent = async (componentData) => {
  const tid = toast.loading("Creating new component...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_PRODUCT,
      componentData,
    );
    toast.success("Component created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg =
      error.response?.data?.message || "Failed to create component";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};

// 2. Get All Components
export const fetchComponents = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_PRODUCTS, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Components Error:", error);
    throw error;
  }
};

// 2.1 Get Components by Location
export const fetchComponentsByLocation = async (location) => {
  try {
    const normalizedLoc = String(location).toLowerCase();
    const response = await axiosInstance.get(API_ENDPOINTS.GET_BY_LOCATION(normalizedLoc));
    return response.data;
  } catch (error) {
    console.error("Fetch Components By Location Error:", error);
    throw error;
  }
};

// 2.2 Get Single Component by ID
export const fetchSingleComponent = async (id) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SINGLE_PRODUCT(id));
    return response.data;
  } catch (error) {
    console.error("Fetch Single Component Error:", error);
    throw error;
  }
};

// 2.3 Get Component Details by Location (Backward Compatibility for Services)
export const fetchComponentDetailsByLocation = async (id, location) => {
  try {
    // If the backend still supports this endpoint, use it. 
    // Otherwise, fallback to single component fetch.
    const normalizedLoc = String(location).toLowerCase();
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SINGLE_PRODUCT(id), {
      params: { location: normalizedLoc }
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Component Details By Location Error:", error);
    throw error;
  }
};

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

// 3. Update Component
export const updateComponent = async (id, data) => {
  const tid = toast.loading("Updating component details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_PRODUCT(id),
      restOfData,
    );
    toast.success("Component updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Delete Component
export const removeComponent = async (id) => {
  const tid = toast.loading("Removing component...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_PRODUCT(id),
    );
    toast.success("Component removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to delete component"), { id: tid });
    throw error;
  }
};

// 5. Toggle Component Status (Active/Inactive)
export const toggleComponentStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating component..." : "Deactivating component...",
  );

  try {
    const productId = typeof id === "object" ? (id?.$oid || id?._id || id) : id;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_PRODUCT_STATUS(productId),
      { isActive: newStatus },
    );

    toast.success(
      `Component ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update component status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const updateProductStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking
    ? toast.loading("Checking impact...")
    : toast.loading("Updating product status...");

  try {
    const productId = typeof id === "object" ? (id?.$oid || id?._id || id) : id;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_PRODUCT_STATUS(productId),
      payload,
    );

    if (isChecking) {
      toast.dismiss(tid);
    } else {
      toast.success("Product status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update product status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 6. Create Component Item (For Bundles)
export const createComponentItem = async (itemData) => {
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_COMPONENT_ITEM,
      itemData,
    );
    return response.data;
  } catch (error) {
    console.error("Create Component Item Error:", error);
    throw error;
  }
};

// 7. Get Component Items (For Bundles)
export const fetchComponentItems = async (compId) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_COMPONENT_ITEMS(compId));
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Component Items Error:", error);
    throw error;
  }
};
// Alias exports to maintain backward compatibility with ServiceDetail imports
export const fetchProducts = fetchComponents;
export const fetchProductsByLocation = fetchComponentsByLocation;
export const fetchSingleProduct = fetchSingleComponent;
// Duplicate re-export removed – function already exported above

export const fetchAdminComponents = async (params = {}) => (await axiosInstance.get("/component/admin", { params })).data;
