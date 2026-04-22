import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/location";
import { toast } from "react-hot-toast";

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
  const payload = {
    ...locationData,
    pincode: Number(locationData.pincode),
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

// 3. Get All Locations (No toast loading here because it's usually called on page load)
export const fetchLocations = async (filters = {}) => {
  console.group("📡 [API Call]: Fetch Filtered Locations");
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_LOCATIONS, {
      params: filters, // axios auto-converts this to ?searchTerm=abc&cityFilter=xyz
    });
    console.log("✅ [Fetch Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ [Fetch Failed]:", error.response?.data || error.message);
    // toast.error("Failed to fetch locations list"); // Removed redundant toast
    throw error;
  } finally {
    console.groupEnd();
  }
};

// 4. Update Location
export const updateLocation = async (id, data) => {
  const tid = toast.loading("Updating location details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const payload = {
      ...restOfData,
      pincode: data.pincode ? Number(data.pincode) : undefined,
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

// 6. Create City/State (As per your requirement)
export const createCity = async (cityData) => {
  const tid = toast.loading("Creating new city/state...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_CITY,
      cityData,
    );
    toast.success("City/State created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create city"), { id: tid });
    throw error;
  }
};

// 7. Get All Cities (Agar aapko locations se alag city ki list chahiye)
export const fetchAllCities = async (params = {}) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_CITY, {
      params,
    });
    // Backend response format ke hisab se adjust karein (e.g., response.data.data ya response.data)
    const result = response.data?.data || response.data;
    return Array.isArray(result) ? result : (result?.data || []);
  } catch (error) {
    console.error("Fetch Cities Error:", error);
    // toast.error("Failed to fetch cities list"); // Removed redundant toast
    throw error;
  }
};

// Update City
export const updateCity = async (id, data) => {
  const tid = toast.loading("Updating city details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_CITY(id),
      restOfData,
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
// locationServices.js
export const createState = async (stateData) => {
  const tid = toast.loading("Creating new state...");
  try {
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_STATE,
      stateData,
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
    const result = response.data?.data || response.data;
    return Array.isArray(result) ? result : (result?.data || []);
  } catch (error) {
    console.error("Fetch States Error:", error);
    // toast.error("Failed to fetch states list"); // Removed redundant toast
    throw error;
  }
};

// Update State
export const updateState = async (id, data) => {
  const tid = toast.loading("Updating state details...");
  try {
    const { _id, __v, createdAt: _c, updatedAt: _u, ...restOfData } = data;
    const response = await axiosInstance.patch(
      API_ENDPOINTS.UPDATE_STATE(id),
      restOfData,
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
