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
    toast.error("Failed to fetch services list");
    throw error;
  }
};

// 2.5 Get Service Detail (with Mandatory Location)
export const fetchServiceDetail = async (id, location) => {
  if (!location) return null;
  try {
    // Normalize location to lowercase to match variant data
    const normalizedLoc = String(location).toLowerCase();
    const response = await axiosInstance.get(API_ENDPOINTS.GET_SERVICE_DETAIL(id, encodeURIComponent(normalizedLoc)));
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Service Detail Error:", error);
    toast.error("Failed to load service detail");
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

// 6. Add Products to Subservice
export const addSubserviceProducts = async (serviceId, subserviceId, variantIds) => {
  const tid = toast.loading("Mapping items to subservice...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.ADD_PRODUCTS_TO_SUBSERVICE(serviceId, subserviceId),
      { variantIds },
    );
    toast.success("Successfully mapped!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to map items"), { id: tid });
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
