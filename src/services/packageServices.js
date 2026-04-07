import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/package";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMessage) => {
  return error.response?.data?.message || defaultMessage;
};

// 1. Fetch All Packages (with Query Params)
export const fetchPackages = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_PACKAGES, { params });
    // User mentioned: /package?isActive=true&search=funeral
    return response.data;
  } catch (error) {
    console.error("Fetch Packages Error:", error);
    throw error;
  }
};

// 2. Create Package
export const createPackage = async (packageData) => {
  const tid = toast.loading("Creating package...");
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.CREATE_PACKAGE, packageData);
    toast.success("Package created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create package"), { id: tid });
    throw error;
  }
};

// 3. Update Package
export const updatePackage = async (id, packageData) => {
  const tid = toast.loading("Updating package...");
  try {
    // API uses PATCH as per request
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_PACKAGE(id), packageData);
    toast.success("Package updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update package"), { id: tid });
    throw error;
  }
};

// 4. Delete Package
export const removePackage = async (id) => {
  const tid = toast.loading("Deleting package...");
  try {
    const response = await axiosInstance.delete(API_ENDPOINTS.DELETE_PACKAGE(id));
    toast.success("Package deleted successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to delete package"), { id: tid });
    throw error;
  }
};

// 5. Fetch Single Package (Mocked or API if exists)
export const fetchPackageDetail = async (id) => {
  try {
    // If there's no single fetch, we get all and find
    const res = await fetchPackages();
    const all = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
    const found = all.find(p => (p._id === id || p.id === id));
    return found;
  } catch (error) {
    console.error("Fetch Package Detail Error:", error);
    throw error;
  }
};

// 6. Update Package Status (isActive toggle)
export const updatePackageStatus = async (id, isActive) => {
  const tid = toast.loading(`${isActive ? "Activating" : "Deactivating"} package...`);
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_STATUS(id), { isActive });
    toast.success(`Package ${isActive ? "activated" : "deactivated"} successfully!`, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update package status"), { id: tid });
    throw error;
  }
};
