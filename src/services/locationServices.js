import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/location";
import { toast } from "react-hot-toast";
import { collectPages } from "../pages/listingBatch.mjs";

// Helper function to extract error messages
const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Image Upload
export const uploadLocationImage = async (file) => {
  const tid = toast.loading("Uploading image...");
  const formData = new FormData();
  formData.append("image", file);

  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.UPLOAD_IMAGE,
      formData,
    );
    toast.success("Image uploaded!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Image upload failed"), { id: tid });
    throw error;
  }
};

// 2. Create Location
export const createLocation = async (locationData) => {
  const tid = toast.loading("Creating new location...");

  // Transform data as per new API requirement
  const payload = {
    name: locationData.name,
    country: locationData.country || "India",
    stateId: locationData.stateId || locationData.state, // Map from form 'state'
    cityId: locationData.cityId || locationData.city,   // Map from form 'city'
    fullAddress: locationData.fullAddress,
    pincode: locationData.pincode,
    image: locationData.image,
    description: locationData.description,
    location: {
      type: "Point",
      coordinates: locationData.location?.coordinates || [0, 0],
    },
  };

  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_LOCATION,
      payload,
    );
    toast.success("Location created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create location"), { id: tid });
    throw error;
  }
};

// 3. Get All Locations
export const fetchLocations = async (filters = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_LOCATIONS, {
      params: filters,
    });

    const responseData = response.data?.data || response.data;

    // Normalize function
    const normalize = (item) => {
      const normalizedId = item.id || item._id?.$oid || item._id;
      return {
        ...item,
        id: normalizedId,
        state: item.state?.name || item.state,
        city: item.city?.name || item.city,
        stateId: item.state?.id || item.state?._id || item.stateId,
        cityId: item.city?.id || item.city?._id || item.cityId
      };
    };

    if (Array.isArray(responseData)) {
      return responseData.map(normalize);
    } else if (responseData?.data && Array.isArray(responseData.data)) {
      return {
        ...responseData,
        data: responseData.data.map(normalize)
      };
    }

    return responseData || [];
  } catch (error) {
    console.error("Fetch Locations Error:", error);
    throw error;
  }
};

// Fetch one location page while preserving pagination.
export const fetchLocationsPage = async (params = {}) => {
  const response = await axiosInstance.get(
    API_ENDPOINTS.GET_ALL_LOCATIONS,
    { params }
  );

  const result = response.data;

  if (!Array.isArray(result?.data)) {
    throw new Error(
      "Unexpected location listing response"
    );
  }

  const normalizedData = result.data.map(item => ({
    ...item,

    id:
      item.id ||
      item._id?.$oid ||
      item._id,

    state:
      item.state?.name ||
      item.state,

    city:
      item.city?.name ||
      item.city,

    stateId:
      item.state?.id ||
      item.state?._id ||
      item.stateId,

    cityId:
      item.city?.id ||
      item.city?._id ||
      item.cityId,
  }));

  return {
    ...result,
    data: normalizedData,
  };
};


// Fetch every active location for catalogue selection.
export const fetchAllLocationsForSelection = async () => {
  return collectPages(
    fetchLocationsPage,
    {
      sortBy: "createdAt",
      sortOrder: "desc",
    }
  );
};

// 3.1 Get Single Location
export const fetchLocationById = async (id) => {
  if (!id || id === "undefined") return null;
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.GET_SINGLE_LOCATION, {
      locationIds: [id]
    });
    const responseData = response.data?.data || response.data;
    const item = Array.isArray(responseData) ? responseData[0] : responseData;

    if (!item) return null;
    return {
      ...item,
      state: item.state?.name || item.state,
      city: item.city?.name || item.city,
      stateId: item.state?._id || item.state?.id || (typeof item.state === 'string' ? item.state : item.stateId),
      cityId: item.city?._id || item.city?.id || (typeof item.city === 'string' ? item.city : item.cityId),
    };
  } catch (error) {
    console.error("Fetch Single Location Error:", error);
    throw error;
  }
};

export const fetchLocationsByIds = async (ids) => {
  if (!ids || ids.length === 0) return [];
  try {
    const response = await axiosInstance.post(API_ENDPOINTS.GET_SINGLE_LOCATION, {
      locationIds: ids
    });
    let responseData = response.data?.data || response.data?.locations || response.data;
    if (responseData?.locations) responseData = responseData.locations;
    if (!Array.isArray(responseData)) return responseData ? [responseData] : [];
    return responseData;
  } catch (error) {
    console.error("Fetch Locations by IDs Error:", error);
    return [];
  }
};

// 4. Update Location
export const updateLocation = async (id, data) => {
  const tid = toast.loading("Updating location details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const payload = {
      ...restOfData,
      pincode: data.pincode ? String(data.pincode) : undefined,
      location: data.location || {
        type: "Point",
        coordinates: [0, 0],
      },
    };

    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_LOCATION(id),
      payload,
      {
        headers: { "Content-Type": "application/json" },
      },
    );

    toast.success("Location updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    console.error("Update Error:", error.response?.data || error.message);
    throw error;
  }
};

// 5. Delete Location
export const removeLocation = async (id) => {
  const tid = toast.loading("Removing location...");
  console.group(`📡 [API Call]: Delete Location ID: ${id}`);
  try {
    // ⚠️ UPDATE: Idhar 2nd argument mein data bhejna mandatory hai
    const response = await axiosInstance.patch(
      API_ENDPOINTS.DELETE_LOCATION(id),
      { status: false }, // <--- Ye wo body hai jo backend mang raha hai
    );

    toast.success("Location removed successfully!", { id: tid });
    console.log("✅ [Delete Success]:", response.data);
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete location");
    toast.error(msg, { id: tid });
    console.error("❌ [Delete Failed]:", error.response?.data || error.message);
    throw error;
  } finally {
    console.groupEnd();
  }
};

// 5.1 Toggle Location Status
export const toggleLocationStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating location..." : "Deactivating location...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_LOCATION_STATUS(id),
      { status: newStatus, isActive: newStatus },
    );

    toast.success(
      `Location ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update location status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const updateLocationStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking
    ? toast.loading("Checking impact...")
    : toast.loading("Updating location status...");

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_LOCATION_STATUS(id),
      payload,
    );

    if (isChecking) {
      toast.dismiss(tid);
    } else {
      toast.success("Location status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update location status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 6. Create City
export const createCity = async (cityData) => {
  const tid = toast.loading("Creating new city...");

  // Transform data
  const payload = {
    name: cityData.city || cityData.name,
    country: cityData.country || "India",
    stateId: cityData.stateId || cityData.state,
    image: cityData.image,
    description: cityData.description,
    location: {
      type: "Point",
      coordinates: cityData.location?.coordinates || [0, 0],
    },
  };

  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_CITY,
      payload,
    );
    toast.success("City created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create city"), { id: tid });
    throw error;
  }
};

// 7. Get All Cities
export const fetchAllCities = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_CITY, {
      params,
    });
    let result = response.data?.data || response.data;

    const normalize = (item) => ({
      ...item,
      id: item.id || item._id?.$oid || item._id,
      city: item.name || item.city, // Map 'name' from backend to 'city' for UI
      state: item.stateId?.name || item.state, // Extract state name from nested stateId object
      // Store IDs separately for editing/selection
      stateIdVal: item.stateId?._id || item.stateId,
    });

    if (Array.isArray(result)) {
      result = result.map(normalize);
    } else if (result?.data && Array.isArray(result.data)) {
      result.data = result.data.map(normalize);
    }

    return Array.isArray(result) ? result : (result?.data || []);
  } catch (error) {
    console.error("Fetch Cities Error:", error);
    throw error;
  }
};

// Update City
export const updateCity = async (id, data) => {
  const tid = toast.loading("Updating city details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, state, city, ...restOfData } = data;

    // Ensure payload strictly follows the schema format required by backend
    const payload = {
      name: restOfData.name || city || "",
      country: restOfData.country || "India",
      stateId: restOfData.stateId || (typeof state === 'object' ? state.id || state._id : state),
      image: restOfData.image || "",
      description: restOfData.description || "",
      isActive: restOfData.isActive !== undefined ? restOfData.isActive : true,
      location: restOfData.location || {
        type: "Point",
        coordinates: [0, 0]
      }
    };

    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CITY(id),
      payload,
    );
    toast.success("City updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// Delete City
export const removeCity = async (id) => {
  const tid = toast.loading("Removing city...");
  try {
    // ⚠️ PATCH method for deletion as per state logic
    const response = await axiosInstance.patch(API_ENDPOINTS.DELETE_CITY(id), {
      status: false,
    });
    toast.success("City removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete city");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 7.1 Toggle City Status
export const toggleCityStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating city..." : "Deactivating city...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CITY_STATUS(id),
      { status: newStatus, isActive: newStatus },
    );

    toast.success(
      `City ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update city status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const updateCityStatusAPI = async (id, payload, isChecking = false) => {
  const tid = isChecking
    ? toast.loading("Checking impact...")
    : toast.loading("Updating city status...");

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CITY_STATUS(id),
      payload,
    );

    if (isChecking) {
      toast.dismiss(tid);
    } else {
      toast.success("City status updated successfully", { id: tid });
    }
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update city status");
    toast.error(msg, { id: tid });
    throw error;
  }
};
// locationServices.js
export const createState = async (stateData) => {
  const tid = toast.loading("Creating new state...");

  // Transform data as per new API requirement
  const payload = {
    name: stateData.state || stateData.name,
    gstCode: stateData.gstCode,
    country: stateData.country || "India",
    image: stateData.image,
    description: stateData.description,
    location: {
      type: "Point",
      coordinates: stateData.location?.coordinates || [0, 0],
    },
  };

  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_STATE,
      payload,
    );
    toast.success("State created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create state"), { id: tid });
    console.error("State Creation Error:", error.response?.data);
    throw error;
  }
};

// 4. Get All States
export const fetchAllStates = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_STATE, {
      params,
    });
    let result = response.data?.data || response.data;

    // Normalize response: Ensure 'state' exists if backend sends 'name'
    if (Array.isArray(result)) {
      result = result.map(item => ({
        ...item,
        id: item.id || item._id?.$oid || item._id,
        state: item.state || item.name // Backward compatibility for UI
      }));
    } else if (result?.data && Array.isArray(result.data)) {
      result.data = result.data.map(item => ({
        ...item,
        id: item.id || item._id?.$oid || item._id,
        state: item.state || item.name
      }));
    }

    return Array.isArray(result) ? result : (result?.data || []);
  } catch (error) {
    console.error("Fetch States Error:", error);
    throw error;
  }
};

// Update State
export const updateState = async (id, data) => {
  const tid = toast.loading("Updating state details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, state, ...restOfData } = data;

    // Ensure payload strictly follows the schema format required by backend
    const payload = {
      name: restOfData.name || state || "",
      description: restOfData.description || "",
      image: restOfData.image || "",
      gstCode: restOfData.gstCode ? String(restOfData.gstCode) : "00", // Fallback to "00" if totally missing to pass 2-digit validation
      isActive: restOfData.isActive !== undefined ? restOfData.isActive : true,
      location: restOfData.location || {
        type: "Point",
        coordinates: [0, 0]
      }
    };

    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_STATE(id),
      payload,
    );
    toast.success("State updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

// Delete State
export const removeState = async (id) => {
  const tid = toast.loading("Removing state...");
  try {
    // ⚠️ User requested PATCH method for deletion
    const response = await axiosInstance.patch(API_ENDPOINTS.DELETE_STATE(id), {
      status: false,
    });
    toast.success("State removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete state");
    toast.error(msg, { id: tid });
    throw error;
  }
};

// 7.2 Toggle State Status
export const toggleStateStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating state..." : "Deactivating state...",
  );

  try {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_STATE_STATUS(id),
      { status: newStatus, isActive: newStatus },
    );

    toast.success(
      `State ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid },
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update state status");
    toast.error(msg, { id: tid });
    throw error;
  }
};
