import axiosInstance from "../api/axiosInstance";
import { toast } from "react-hot-toast";

// Helper function to extract error messages
const successful = (response) => {
  if (response.data?.success !== true)
    throw new Error(response.data?.message || "Unexpected notification API response.");
  return response.data;
};

const handleError = (error, defaultMsg) => {
  return error.response?.data?.message || error.message || defaultMsg;
};

// 1. Fetch Notification Templates
export const fetchNotificationTemplates = async (params = {}) => {
  try {
    const response = await axiosInstance.get("/notification/admin/templates", {
      params,
    });
    return successful(response);
  } catch (error) {
    console.error("Fetch Notification Templates Error:", error);
    throw error;
  }
};

// 1.5 Fetch Notification Template by ID
export const fetchNotificationTemplateById = async (id) => {
  try {
    const response = await axiosInstance.get(`/notification/admin/templates/${id}`);
    return successful(response);
  } catch (error) {
    console.error("Fetch Notification Template By ID Error:", error);
    throw error;
  }
};

// 2. Create Notification Template
export const createNotificationTemplate = async (templateData) => {
  const tid = toast.loading("Creating template...");
  try {
    const response = await axiosInstance.post("/notification/admin/templates", templateData);
    successful(response);
    toast.success("Template created successfully!", { id: tid });
    return successful(response);
  } catch (error) {
    toast.error(handleError(error, "Failed to create template"), { id: tid });
    throw error;
  }
};

// 3. Update Notification Template
export const updateNotificationTemplate = async (id, templateData) => {
  const tid = toast.loading("Updating template...");
  try {
    const response = await axiosInstance.patch(`/notification/admin/templates/${id}`, templateData);
    successful(response);
    toast.success("Template updated successfully!", { id: tid });
    return successful(response);
  } catch (error) {
    toast.error(handleError(error, "Failed to update template"), { id: tid });
    throw error;
  }
};

// 4. Delete/Remove Notification Template
export const removeNotificationTemplate = async (id) => {
  const tid = toast.loading("Removing template...");
  try {
    const response = await axiosInstance.delete(`/notification/admin/templates/${id}`);
    successful(response);
    toast.success("Template removed successfully!", { id: tid });
    return successful(response);
  } catch (error) {
    toast.error(handleError(error, "Failed to remove template"), { id: tid });
    throw error;
  }
};

// 5. Retry Push Notification
export const retryPushNotification = async (notificationId) => {
  const tid = toast.loading("Retrying push notification...");
  try {
    const response = await axiosInstance.post(
      `/notification/admin/${notificationId}/retry-push`,
      {},
    );
    successful(response);
    toast.success("Push notification retry initiated successfully!", { id: tid });
    return successful(response);
  } catch (error) {
    toast.error(handleError(error, "Failed to retry push notification"), { id: tid });
    throw error;
  }
};

// 6. Send Push Notification
export const sendPushNotification = async (payload) => {
  const tid = toast.loading("Sending push notification...");
  try {
    const response = await axiosInstance.post("/notification/admin/send", payload);
    const result = successful(response);
    const { totalRecipients, pushQueued } = result.data || {};
    if (!Number.isInteger(totalRecipients) || !Number.isInteger(pushQueued))
      throw new Error("Unexpected broadcast response. Check the inbox before retrying.");
    if (!totalRecipients) toast("No eligible recipients accepted this notification.", { id: tid });
    else
      toast.success(
        `Created for ${totalRecipients} recipient(s); ${pushQueued} push job(s) queued. Delivery not confirmed.`,
        { id: tid },
      );
    return result;
  } catch (error) {
    toast.error(handleError(error, "Failed to send push notification"), { id: tid });
    throw error;
  }
};

function auditData(response) {
  const data = successful(response).data;
  if (
    !Number.isInteger(data?.expected) ||
    !Number.isInteger(data?.configured) ||
    !Array.isArray(data?.issues)
  )
    throw new Error("Unexpected template audit response.");
  return data;
}

export const fetchNotificationTemplateAudit = async () =>
  auditData(await axiosInstance.get("/notification/admin/template-audit"));

export const seedMissingNotificationTemplates = async () =>
  auditData(await axiosInstance.post("/notification/admin/template-audit/seed-missing", {}));

// Personal in-app notifications (not admin templates).
export const fetchMyNotifications = async (params = {}) =>
  successful(await axiosInstance.get("/notification", { params })).data;

export const fetchUnreadNotificationCount = async () =>
  successful(await axiosInstance.get("/notification/unread-count")).data;

export const markNotificationRead = async (id) =>
  successful(await axiosInstance.patch(`/notification/${id}/read`)).data;

export const markAllNotificationsRead = async () =>
  successful(await axiosInstance.patch("/notification/read-all")).data;

export const deleteMyNotification = async (id) =>
  successful(await axiosInstance.delete(`/notification/${id}`)).data;
