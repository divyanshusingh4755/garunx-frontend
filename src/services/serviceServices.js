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
    const response = await axiosInstance.post(API_ENDPOINTS.CREATE_SERVICE, serviceData);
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
    throw error;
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
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_SERVICE(id), restOfData);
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
export const createSubservice = async (subserviceData) => {
  const tid = toast.loading("Adding subservice...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_SUBSERVICE_GLOBAL,
      subserviceData,
    );
    toast.success("Subservice added!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add subservice"), { id: tid });
    throw error;
  }
};

// 5.5 Get Subservices (Global or filtered by serviceId)
export const fetchSubservices = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.CREATE_SUBSERVICE_GLOBAL, {
      params,
    });
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Subservices Error:", error);
    throw error;
  }
};

// Update Subservice Global
export const updateSubserviceGlobal = async (subserviceId, subserviceData) => {
  const tid = toast.loading("Updating subservice...");
  try {
    const {
      _id,
      __v,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      productIds: _productIds,
      ...rest
    } = subserviceData;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_SUBSERVICE_GLOBAL(subserviceId),
      rest,
    );
    toast.success("Subservice updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to update subservice"), { id: tid });
    throw error;
  }
};

// Toggle/Delete Subservice Global
export const deleteSubserviceGlobal = async (subserviceId, newStatus) => {
  const tid = toast.loading(newStatus ? "Activating subservice..." : "Removing subservice...");
  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.DELETE_SUBSERVICE_GLOBAL(subserviceId),
      { status: newStatus },
    );
    toast.success(`Subservice ${newStatus ? "activated" : "removed"}!`, { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, `Failed to ${newStatus ? "activate" : "remove"} subservice`), {
      id: tid,
    });
    throw error;
  }
};

// 6. Add Variants to Subservice (with metadata)
export const addSubserviceProducts = async (
  serviceId,
  subserviceId,
  variants,
  showToast = true,
) => {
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
export const removeSubserviceProduct = async (
  serviceId,
  subserviceId,
  variantId,
  showToast = true,
) => {
  const tid = showToast ? toast.loading("Removing mapping...") : null;
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_SUB_PRODUCT(serviceId, subserviceId, variantId),
    );
    if (showToast) toast.success("Successfully removed!", { id: tid });
    return response.data;
  } catch (error) {
    if (showToast) toast.error(handleError(error, "Failed to remove mapping"), { id: tid });
    throw error;
  }
};

// 6.6 Update Variant in Subservice (PATCH)
export const updateSubserviceVariant = async (
  serviceId,
  subserviceId,
  variantId,
  metadata,
  showToast = true,
) => {
  const tid = showToast ? toast.loading("Updating variant...") : null;
  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_SUB_VARIANT(serviceId, subserviceId, variantId),
      metadata,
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
    const {
      _id,
      __v,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      productIds: _productIds,
      ...rest
    } = subserviceData;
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

export const fetchServiceDiagnostics = async (serviceId) => {
  try {
    const response = await axiosInstance.get(`${API_ENDPOINTS.SERVICE_DIAGNOSTICS(serviceId)}`);
    return response.data?.data || response.data;
  } catch (error) {
    console.error("Fetch Service Diagnostics Error:", error);
    throw error;
  }
};

// 8. Toggle Service Status (Active/Inactive)
export const updateServiceStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking
    ? toast.loading("Checking impact...")
    : toast.loading("Updating service status...");

  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.UPDATE_SERVICE_STATUS(id), payload);

    if (isChecking) {
      toast.dismiss(tid);
    } else {
      toast.success("Service status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update service status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 9. Add Locations to Service
export const addServiceLocations = async (serviceId, locationIds) => {
  const tid = toast.loading("Adding locations to service...");
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADD_LOCATIONS_TO_SERVICE(serviceId), {
      locations: locationIds,
    });
    toast.success("Locations added successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add locations"), { id: tid });
    throw error;
  }
};

// 10. Remove Location from Service
export const removeServiceLocation = async (serviceId, locationId) => {
  const tid = toast.loading("Removing location from service...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_LOCATION_FROM_SERVICE(serviceId, locationId),
    );
    toast.success("Location removed!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove location"), { id: tid });
    throw error;
  }
};

// 11. Add Tiers to Service
export const addServiceTiers = async (serviceId, tierIds) => {
  const tid = toast.loading("Adding tiers to service...");
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.ADD_TIERS_TO_SERVICE(serviceId), {
      tiers: tierIds,
    });
    toast.success("Tiers added successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to add tiers"), { id: tid });
    throw error;
  }
};

// 12. Remove Tier from Service
export const removeServiceTier = async (serviceId, tierId) => {
  const tid = toast.loading("Removing tier from service...");
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.REMOVE_TIER_FROM_SERVICE(serviceId, tierId),
    );
    toast.success("Tier removed!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to remove tier"), { id: tid });
    throw error;
  }
};

// 13. Bulk Create Service Components
export const bulkCreateServiceComponents = async (data, isDelete = false) => {
  const tid = toast.loading(isDelete ? "Removing component..." : "Saving service components...");
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.BULK_SERVICE_COMPONENTS, data);
    toast.success(isDelete ? "Component removed!" : "Service components saved successfully!", {
      id: tid,
    });
    return response.data;
  } catch (error) {
    toast.error(
      handleError(error, isDelete ? "Failed to remove component" : "Failed to save components"),
      { id: tid },
    );
    throw error;
  }
};

// 14. Bulk Update Service Pricing
export const bulkUpdateServicePricing = async (data, isDelete = false, showToast = true) => {
  const tid = showToast
    ? toast.loading(isDelete ? "Removing pricing..." : "Updating service pricing...")
    : null;
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.BULK_SERVICE_PRICING, data);
    if (showToast)
      toast.success(isDelete ? "Pricing removed!" : "Service pricing updated successfully!", {
        id: tid,
      });
    return response.data;
  } catch (error) {
    if (showToast)
      toast.error(
        handleError(error, isDelete ? "Failed to remove pricing" : "Failed to update pricing"),
        { id: tid },
      );
    throw error;
  }
};

// 16. Fetch Service Pricing Resolve
export const fetchServicePricing = async (serviceId, tierId, locationId) => {
  try {
    const endpoint = `${API_ENDPOINTS.SERVICE_PRICING_RESOLVE}?serviceId=${serviceId}&tierId=${tierId}&locationId=${locationId}`;
    const response = await axiosInstance.get(endpoint);
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Service Pricing Error:", error);
    throw error;
  }
};

// 16. Fetch Service Full Pricing
export const fetchServiceFullPricing = async (serviceId) => {
  try {
    const endpoint = `${API_ENDPOINTS.SERVICE_FULL(serviceId)}`;
    const response = await axiosInstance.get(endpoint);
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Service Full Pricing Error:", error);
    throw error;
  }
};

// 15. Get Service Components by Tier
export const fetchServiceComponentsByTier = async (serviceId, tierId) => {
  try {
    const response = await axiosInstance.get(
      API_ENDPOINTS.GET_SERVICE_COMPONENTS_BY_TIER(serviceId, tierId),
    );
    return response.data?.data || response.data || [];
  } catch (error) {
    console.error("Fetch Service Components Error:", error);
    throw error;
  }
};

// 17. Add Service Components without replacing existing ones
export const addServiceComponents = async (serviceId, tierId, newComponents) => {
  // Fetch existing components for the tier
  const existingComponents = await fetchServiceComponentsByTier(serviceId, tierId);
  // Combine existing with new components, ensuring no duplicate IDs if needed
  const combined = [...existingComponents, ...newComponents];
  // Use bulk create to save all components
  return bulkCreateServiceComponents(combined);
};
