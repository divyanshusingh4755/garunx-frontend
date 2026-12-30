import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/package";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMessage) => {
  return error.response?.data?.message || defaultMessage;
};

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const val = obj._id || obj.id || obj;

  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    if (val.$oid) return String(val.$oid);
    if (typeof val.toString === "function") {
      const str = val.toString();
      if (str && str !== "[object Object]") return str;
    }
  }
  return String(val);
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
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_STATUS(packageId), {
      isActive,
    });
    toast.success(`Package ${isActive ? "activated" : "deactivated"} successfully!`, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update package status"), { id: tid });
    throw error;
  }
};

// 7. Fetch Package Diagnostics
export const fetchPackageDiagnostics = async (id) => {
  const packageId = findId(id);
  try {
    const response = await axiosInstance.get(`/package/${packageId}/diagnostics`);
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Package Diagnostics Error:", error);
    throw error;
  }
};

// 7. Add Locations to Package (POST /package/:id/locations)
export const addPackageLocations = async (id, locations, isDelete = false) => {
  const loadingMsg = isDelete ? "Removing location..." : "Adding locations...";
  const successMsg = isDelete ? "Location removed successfully!" : "Locations added successfully!";
  const errorMsg = isDelete ? "Failed to remove location" : "Failed to add locations";

  const tid = toast.loading(loadingMsg);
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADD_PACKAGE_LOCATIONS(id), {
      locations,
    });
    toast.success(successMsg, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, errorMsg), { id: tid });
    throw error;
  }
};

// Add Tiers to Package (POST /package/:id/tiers)
export const addPackageTiers = async (id, tiers, isDelete = false) => {
  const loadingMsg = isDelete ? "Removing tier..." : "Adding tiers...";
  const successMsg = isDelete ? "Tier removed successfully!" : "Tiers added successfully!";
  const errorMsg = isDelete ? "Failed to remove tier" : "Failed to add tiers";

  const tid = toast.loading(loadingMsg);
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADD_PACKAGE_TIERS(id), { tiers });
    toast.success(successMsg, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, errorMsg), { id: tid });
    throw error;
  }
};

// Delete Location from Package (DELETE /package/:id/locations/:locId)
export const deletePackageLocation = async (packageId, locId) => {
  const tid = toast.loading("Removing location...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_PACKAGE_LOCATION(packageId, locId),
    );
    toast.success("Location removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove location"), { id: tid });
    throw error;
  }
};

// Delete Tier from Package (DELETE /package/:id/tiers/:tierId)
export const deletePackageTier = async (packageId, tierId) => {
  const tid = toast.loading("Removing tier...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_PACKAGE_TIER(packageId, tierId),
    );
    toast.success("Tier removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove tier"), { id: tid });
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

// 9. Bulk Save Package Tier Services Map (POST /package-tier-map/bulk)
export const bulkSavePackageTierMap = async ({ payload, isDelete = false }) => {
  const loadingMsg = isDelete ? "Removing service mapping..." : "Saving package services...";
  const successMsg = isDelete
    ? "Service mapping removed successfully!"
    : "Package services saved successfully!";
  const errorMsg = isDelete
    ? "Failed to remove service mapping"
    : "Failed to save package services";

  const tid = toast.loading(loadingMsg);
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.BULK_PACKAGE_TIER_MAP, payload);
    toast.success(successMsg, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, errorMsg), { id: tid });
    throw error;
  }
};

// 10. Fetch Package Services Mapped to Tier (GET /package-tier-map/:packageId/:tierId)
export const fetchPackageServicesByTier = async (packageId, tierId) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PACKAGE_TIER_MAP(packageId, tierId));
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Package Services by Tier Error:", error);
    throw error;
  }
};

// 11. Delete Package Tier Map (DELETE /package-tier-map/:packageId/:tierId)
export const deletePackageTierMap = async (packageId, tierId) => {
  const tid = toast.loading("Removing service mapping...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_PACKAGE_TIER_MAP(packageId, tierId),
    );
    toast.success("Service mapping removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove service mapping"), { id: tid });
    throw error;
  }
};

// 11. Bulk Save Package Tier Services Pricing (POST /package-tier-pricing/bulk)
export const bulkSavePackagePricing = async (payload, _isDelete = false, showToast = true) => {
  void _isDelete;
  const tid = showToast ? toast.loading("Saving package pricing...") : null;
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.BULK_PACKAGE_TIER_PRICING, payload);
    if (showToast) toast.success("Package pricing saved successfully!", { id: tid });
    return response.data;
  } catch (error) {
    if (showToast) toast.error(handleError(error, "Failed to save package pricing"), { id: tid });
    throw error;
  }
};

// 12. Fetch Package Pricing by Tier (GET /package-tier-pricing/resolve?packageId=...&tierId=...)
export const fetchPackagePricingByTier = async (packageId, tierId) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PACKAGE_TIER_PRICING, {
      params: { packageId, tierId },
    });
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Package Pricing Error:", error);
    throw error;
  }
};

// 12b. Fetch Resolved Package Pricing (GET /package-tier-pricing/resolve?packageId=...&tierId=...&locationId=...)
export const fetchResolvedPackagePricing = async (packageId, tierId, locationId) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PACKAGE_TIER_PRICING, {
      params: { packageId, tierId, locationId },
    });
    return response.data?.data || response.data || null;
  } catch (error) {
    console.error("Fetch Resolved Package Pricing Error:", error);
    throw error;
  }
};

// 13. Fetch Package Full Details (GET /package/:id/full)
export const fetchPackageFullDetails = async (id, customHeaders = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_PACKAGE_FULL(id), {
      headers: customHeaders,
    });
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Package Full Details Error:", error);
    throw error;
  }
};
