import axiosInstance from "../api/axiosInstance";
import { POLICY_ENDPOINTS } from "../api/endpoints/policy";
import { toast } from "react-hot-toast";

const handleError = (error, defaultMsg) => {
  const msg = error.response?.data?.message || error.message || defaultMsg;
  if (typeof msg === 'string' && msg.includes('E11000 duplicate key error')) {
    return "An active policy of this type already exists for this user type.";
  }
  return msg;
};

export const createPolicy = async (policyData) => {
  const tid = toast.loading("Creating new policy...");
  try {
    const { type, userType, title, content } = policyData;
    const response = await axiosInstance.post(
      POLICY_ENDPOINTS.CREATE_POLICY,
      { type, userType, title, content }
    );
    toast.success("Policy created successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Failed to create policy"), { id: tid });
    throw error;
  }
};

export const fetchPolicies = async (params = {}) => {
  try {
    const response = await axiosInstance.get(POLICY_ENDPOINTS.GET_ALL_POLICIES, {
      params,
    });
    return response.data;
  } catch (error) {
    console.error("Fetch Policies Error:", error);
    throw error;
  }
};

export const updatePolicy = async (id, data) => {
  const tid = toast.loading("Updating policy...");
  try {
    // PUT /policy/:id accepts only title and content. Status uses its own endpoint.
    const payload = {};
    if (Object.prototype.hasOwnProperty.call(data, "title")) payload.title = data.title;
    if (Object.prototype.hasOwnProperty.call(data, "content")) payload.content = data.content;
    if (Object.keys(payload).length === 0) {
      throw new Error("Only policy title and content can be updated.");
    }
    const response = await axiosInstance.put(
      POLICY_ENDPOINTS.UPDATE_POLICY(id),
      payload
    );
    toast.success("Policy updated successfully!", { id: tid });
    return response.data;
  } catch (error) {
    toast.error(handleError(error, "Update failed"), { id: tid });
    throw error;
  }
};

export const togglePolicyStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const tid = toast.loading(
    newStatus ? "Activating policy..." : "Deactivating policy..."
  );

  try {
    const response = await axiosInstance.patch(
      POLICY_ENDPOINTS.UPDATE_POLICY_STATUS(id),
      { isActive: newStatus }
    );

    toast.success(
      `Policy ${newStatus ? "activated" : "deactivated"} successfully`,
      { id: tid }
    );
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to update policy status");
    toast.error(msg, { id: tid });
    throw error;
  }
};

export const removePolicy = async (id) => {
  const tid = toast.loading("Removing policy...");
  try {
    const response = await axiosInstance.delete(POLICY_ENDPOINTS.DELETE_POLICY(id));
    toast.success("Policy removed successfully!", { id: tid });
    return response.data;
  } catch (error) {
    const msg = handleError(error, "Failed to delete policy");
    toast.error(msg, { id: tid });
    throw error;
  }
};
