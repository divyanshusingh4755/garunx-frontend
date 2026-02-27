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
export const fetchLocations = async () => {
  console.group("📡 [API Call]: Fetch All Locations");
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_ALL_LOCATIONS);
    console.log("✅ [Fetch Success]:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ [Fetch Failed]:", error.response?.data || error.message);
    toast.error("Failed to fetch locations list");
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
