import axiosInstance from "../api/axiosInstance";
import BRAND_ENDPOINTS from "../api/endpoints/branding";
import { toast } from "react-hot-toast";

export const updateTheme = async (themeData) => {
  const tid = toast.loading("Updating theme settings...");
  try {
    const response = await axiosInstance.patch(BRAND_ENDPOINTS.COLOR, {
      theme: themeData,
    });
    toast.success("Theme updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const errorMsg = error.response?.data?.message || "Failed to update theme";
    toast.error(errorMsg, { id: tid });
    throw error;
  }
};
