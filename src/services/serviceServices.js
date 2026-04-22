import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/service";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Create Service
export const createService = async (serviceData) => {
  const tid = toast.loading("Creating new service...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_SERVICE,
      serviceData,
    );
    toast.success("Service created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create service"), { id: tid });
    throw error;
  }
};

// 2. Get All Services
export const fetchServices = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_SERVICES, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Services Error:", error);
  }
};

// 2.5 Get Service Detail (with Mandatory Location)
export const fetchServiceDetail = async (id, location) => {
  try {
    // Normalize location to lowercase to match variant data if provided
    const normalizedLoc = location ? String(location).toLowerCase() : undefined;
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SERVICE_DETAIL(id, normalizedLoc));
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Service Detail Error:", error);
    // toast.error("Failed to load service detail"); // Removed redundant toast
    throw error;
  }
};

// 3. Update Service
export const updateService = async (id, data) => {
  const tid = toast.loading("Updating service details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_SERVICE(id),
      restOfData,
    );
    toast.success("Service updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 4. Delete Service
export const removeService = async (id) => {
  const tid = toast.loading("Removing service...");
  try {
    const response = await axiosInstance.delete(API_ENDPOINTS.DELETE_SERVICE(id));
    toast.success("Service removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to delete service"), { id: tid });
    throw error;
  }
};
// 5. Create Subservice
export const createSubservice = async (serviceId, subserviceData) => {
  const tid = toast.loading("Adding subservice...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.ADD_SUBSERVICE(serviceId),
      subserviceData,
    );
    toast.success("Subservice added!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add subservice"), { id: tid });
    throw error;
  }
};

// 6. Add Variants to Subservice (with metadata)
export const addSubserviceProducts = async (serviceId, subserviceId, variants, showToast = true) => {
  const tid = showToast ? toast.loading("Mapping items to subservice...") : null;
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.ADD_VARIANTS_TO_SUBSERVICE(serviceId, subserviceId),
      { variants },
    );
    if (showToast) toast.success("Successfully mapped!", { id: tid });
    return response.data;
  } catch (error) {
    if (showToast) toast.error(handleError(error, "Failed to map items"), { id: tid });
    throw error;
  }
};

// 6.5 Remove Variant from Subservice
export const removeSubserviceProduct = async (serviceId, subserviceId, variantId, showToast = true) => {
  const tid = showToast ? toast.loading("Removing mapping...") : null;
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_SUB_PRODUCT(serviceId, subserviceId, variantId)
    );
    if (showToast) toast.success("Successfully removed!", { id: tid });
    return response.data;
  } catch (error) {
    if (showToast) toast.error(handleError(error, "Failed to remove mapping"), { id: tid });
    throw error;
  }
};

// 6.6 Update Variant in Subservice (PATCH)
export const updateSubserviceVariant = async (serviceId, subserviceId, variantId, metadata, showToast = true) => {
  const tid = showToast ? toast.loading("Updating variant...") : null;
  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_SUB_VARIANT(serviceId, subserviceId, variantId),
      metadata
    );
    if (showToast) toast.success("Variant updated!", { id: tid });
    return response.data;
  } catch (error) {
    if (showToast) toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// 7. Update Subservice
export const updateSubservice = async (serviceId, subserviceId, subserviceData) => {
  const tid = toast.loading("Updating subservice...");
  try {
    // Remove metadata if present
    const { _id, __v, createdAt, updatedAt, productIds, ...rest } = subserviceData;
    const response = await axiosInstance.put(
      API_ENDPOINTS.UPDATE_SUBSERVICE(serviceId, subserviceId),
      rest,
    );
    toast.success("Subservice updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update subservice"), { id: tid });
    throw error;
  }
};

// 8. Toggle Service Status (Active/Inactive)
export const toggleServiceStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating service..." : "Deactivating service...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_SERVICE_STATUS(id),
      { isActive: newStatus },
    );

    toast.success(
      `Service ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update service status");
    toast.error(msg, { id: tid });
    throw error;
  }
};
