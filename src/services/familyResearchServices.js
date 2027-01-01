import axiosInstance from "../api/axiosInstance";
import FAMILY_RESEARCH_ENDPOINTS from "../api/endpoints/familyResearch";

export const fetchFamilyResearchPricing = async () => {
  const response = await axiosInstance.get(FAMILY_RESEARCH_ENDPOINTS.GET_PRICING);
  return response.data;
};

export const updateFamilyResearchPricing = async (payload) => {
  const response = await axiosInstance.patch(FAMILY_RESEARCH_ENDPOINTS.UPDATE_PRICING, payload);
  return response.data;
};

export const fetchFamilyResearchRequests = async (params = {}) => {
  const response = await axiosInstance.get(FAMILY_RESEARCH_ENDPOINTS.GET_ALL_REQUESTS, { params });
  if (response.data?.success !== true || !Array.isArray(response.data?.data?.requests))
    throw new Error("Invalid research request list response.");
  return response.data;
};

export const fetchFamilyResearchRequestById = async (requestId) => {
  const response = await axiosInstance.get(FAMILY_RESEARCH_ENDPOINTS.GET_REQUEST_BY_ID(requestId));
  if (response.data?.success !== true || !response.data?.data)
    throw new Error("Research request could not be loaded.");
  return response.data;
};

export const addResearchedFamilyMember = async (treeOwnerId, payload) => {
  const response = await axiosInstance.post(
    FAMILY_RESEARCH_ENDPOINTS.ADD_FAMILY_MEMBER(treeOwnerId),
    payload,
  );
  return response.data;
};

export const completeFamilyResearchRequest = async (requestId, payload) => {
  const response = await axiosInstance.patch(
    FAMILY_RESEARCH_ENDPOINTS.COMPLETE_REQUEST(requestId),
    payload,
  );
  return response.data;
};

export const cancelFamilyResearchRequest = async (requestId, payload) => {
  const response = await axiosInstance.patch(
    FAMILY_RESEARCH_ENDPOINTS.CANCEL_REQUEST(requestId),
    payload,
  );
  return response.data;
};

export const processFamilyResearchRefund = async (requestId) => {
  const response = await axiosInstance.post(FAMILY_RESEARCH_ENDPOINTS.PROCESS_REFUND(requestId));
  return response.data;
};
