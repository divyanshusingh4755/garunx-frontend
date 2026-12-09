import axiosInstance from "../api/axiosInstance";
import { API_ENDPOINTS } from "../api/endpoints/payment";

export const fetchWithdrawals = async (params) => {
  try {
    const response = await axiosInstance.get(API_ENDPOINTS.GET_WITHDRAWALS, { params });
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message || "Failed to fetch withdrawals"
    );
  }
};

export const approveWithdrawal = async (id) => {
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.APPROVE_WITHDRAWAL(id), {});
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message || "Failed to approve withdrawal"
    );
  }
};

export const processingWithdrawal = async (params) => {
  const id = typeof params === "object" ? params.id : params;
  const adminNotes = typeof params === "object" && params.adminNotes ? params.adminNotes : "Transfer initiated";
  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.PROCESSING_WITHDRAWAL(id), {
      adminNotes,
    });
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message || "Failed to mark withdrawal as processing"
    );
  }
};

export const markWithdrawalPaid = async (params) => {
  const id = typeof params === "object" ? params.id : params;
  const paymentMethod = typeof params === "object" && params.paymentMethod ? params.paymentMethod : "NEFT";
  const paymentReference = typeof params === "object" && params.paymentReference ? params.paymentReference : "POSTMAN-NEFT-TEST-001";
  const adminNotes = typeof params === "object" && params.adminNotes ? params.adminNotes : "Manual bank transfer completed";

  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.PAID_WITHDRAWAL(id), {
      paymentMethod,
      paymentReference,
      adminNotes,
    });
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message || "Failed to mark withdrawal as paid"
    );
  }
};

export const rejectWithdrawal = async (params) => {
  const id = typeof params === "object" ? params.id : params;
  const reason = typeof params === "object" && params.reason ? params.reason : "Rejected by admin";
  const adminNotes = typeof params === "object" && params.adminNotes ? params.adminNotes : "";

  try {
    const response = await axiosInstance.patch(API_ENDPOINTS.REJECT_WITHDRAWAL(id), {
      reason,
      adminNotes,
    });
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.message || "Failed to reject withdrawal"
    );
  }
};
