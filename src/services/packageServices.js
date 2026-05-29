import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/package";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMessage) => {
  return error.response?.data?.message || defaultMessage;
};

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id;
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
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PACKAGE_DETAIL(id));
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Package Detail Error:", error);
    throw error;
  }
};

// 6. Update Package Status (isActive toggle)
export const updatePackageStatus = async (id, isActive) => {
  const packageId = findId(id);
  const tid = toast.loading(`${isActive ? "Activating" : "Deactivating"} package...`);
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_STATUS(packageId), { isActive });
    toast.success(`Package ${isActive ? "activated" : "deactivated"} successfully!`, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update package status"), { id: tid });
    throw error;
  }
};

// 7. Add Locations to Package (POST /package/:id/locations)
export const addPackageLocations = async (id, locations) => {
  const tid = toast.loading("Adding locations...");
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADD_PACKAGE_LOCATIONS(id), { locations });
    toast.success("Locations added successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add locations"), { id: tid });
    throw error;
  }
};

// 8. Remove Location from Package (PATCH /package/:id - update full array)
export const removePackageLocation = async (id, locations) => {
  const tid = toast.loading("Removing location...");
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_PACKAGE(id), { locations });
    toast.success("Location removed!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove location"), { id: tid });
    throw error;
  }
};
