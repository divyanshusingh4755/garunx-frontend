import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/location";

// 1. Image Upload (Sahi hai)
export const uploadLocationImage = async (file) => {
  console.group("📡 [API Call]: Image Upload");
  try {
    const formData = new FormData();
    formData.append("image", file);
    const response = await axiosInstance.post(
      API_ENDPOINTS.UPLOAD_IMAGE,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    console.log("✅ [Upload Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ [Upload Failed]:", error.response?.data || error.message);
    throw error;
  } finally {
    console.groupEnd();
  }
};

// 2. Create Location (Sahi hai)
export const createLocation = async (locationData) => {
  console.group("📡 [API Call]: Create Location");
  try {
    const payload = { ...locationData, pincode: Number(locationData.pincode) };
    const response = await axiosInstance.post(
      API_ENDPOINTS.CREATE_LOCATION,
      payload,
    );
    console.log("✅ [Creation Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error(
      "❌ [Creation Failed]:",
      error.response?.data || error.message,
    );
    throw error;
  } finally {
    console.groupEnd();
  }
};

// 3. Get All Locations (Updated with Logs & Endpoints)
export const fetchLocations = async () => {
  console.group("📡 [API Call]: Fetch All Locations");
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_LOCATIONS);
    console.log("✅ [Fetch Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ [Fetch Failed]:", error.response?.data || error.message);
    throw error;
  } finally {
    console.groupEnd();
  }
};

export const updateLocation = async (id, data) => {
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
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    return response.data;
  } catch (error) {
    console.error("Update Error:", error.response?.data || error.message);
    throw error;
  }
};
// 5. Delete Location (Updated with Logs & Endpoints)
export const removeLocation = async (id) => {
  console.group(`📡 [API Call]: Delete Location ID: ${id}`);
  try {
    const response = await axiosInstance.delete(
      API_ENDPOINTS.DELETE_LOCATION(id),
    );
    console.log("✅ [Delete Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ [Delete Failed]:", error.response?.data || error.message);
    throw error;
  } finally {
    console.groupEnd();
  }
};
