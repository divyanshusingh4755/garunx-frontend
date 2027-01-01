import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/payment";
const request = async (method, url, payload) => {
  try {
    const response = await axiosInstance[method](url, payload);
    if (response.data?.success !== true)
      throw new Error(response.data?.message || "Operation could not be confirmed.");
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message || "Withdrawal request failed");
  }
};
const requireId = (id) => {
  if (!/^[a-f\d]{24}$/i.test(id || "")) throw new Error("Invalid withdrawal ID.");
  return id;
};
const notes = (value) => {
  const v = typeof value === "string" ? value.trim() : "";
  if (v.length > 1000) throw new Error("Notes cannot exceed 1000 characters.");
  return v;
};
export const fetchWithdrawals = async (params) =>
  request("get", API_ENDPOINTS.GET_WITHDRAWALS, { params });
export const approveWithdrawal = async (id) =>
  request("patch", API_ENDPOINTS.APPROVE_WITHDRAWAL(requireId(id)), {});
export const processingWithdrawal = async ({ id, adminNotes } = {}) =>
  request("patch", API_ENDPOINTS.PROCESSING_WITHDRAWAL(requireId(id)), {
    adminNotes: notes(adminNotes),
  });
export const markWithdrawalPaid = async ({
  id,
  paymentMethod,
  paymentReference,
  adminNotes,
} = {}) => {
  if (!["NEFT", "IMPS", "RTGS", "UPI", "BANK_TRANSFER", "OTHER"].includes(paymentMethod))
    throw new Error("Select the actual payment method.");
  const reference = typeof paymentReference === "string" ? paymentReference.trim() : "";
  if (!reference || reference.length > 200)
    throw new Error("Enter the actual payment reference (maximum 200 characters).");
  return request("patch", API_ENDPOINTS.PAID_WITHDRAWAL(requireId(id)), {
    paymentMethod,
    paymentReference: reference,
    adminNotes: notes(adminNotes),
  });
};
export const rejectWithdrawal = async ({ id, reason, adminNotes } = {}) => {
  const value = typeof reason === "string" ? reason.trim() : "";
  if (!value || value.length > 500)
    throw new Error("Provide a rejection reason (maximum 500 characters).");
  return request("patch", API_ENDPOINTS.REJECT_WITHDRAWAL(requireId(id)), {
    reason: value,
    adminNotes: notes(adminNotes),
  });
};
