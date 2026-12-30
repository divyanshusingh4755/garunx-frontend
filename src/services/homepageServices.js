import axios from "axios";
import axiosInstance, { BASE_URL } from "../api/axiosInstance";
import HOMEPAGE_ENDPOINTS from "../api/endpoints/homepage";

// Public requests intentionally do not carry admin access tokens or session cookies.
const publicApi = axios.create({ baseURL: BASE_URL, timeout: 15000, withCredentials: false });

export async function getHomepage(signal) {
  const { data } = await publicApi.get(HOMEPAGE_ENDPOINTS.CONTENT, { signal });
  if (!data.success || !data.data) throw new Error("Homepage content unavailable");
  return data.data;
}
export async function submitHomepageEnquiry(payload) {
  const { data } = await publicApi.post(HOMEPAGE_ENDPOINTS.ENQUIRIES, payload);
  if (!data.success) throw new Error(data.message || "Unable to submit request");
  return data.data;
}
export async function updateHomepage(content) {
  const { data } = await axiosInstance.put(HOMEPAGE_ENDPOINTS.CONTENT, { content });
  return data.data;
}
export async function getHomepageEnquiries(params) {
  const { data } = await axiosInstance.get(HOMEPAGE_ENDPOINTS.ENQUIRIES, { params });
  return data;
}

export async function getHomepageCities(signal) {
  const { data } = await publicApi.get("/homepage/cities", { signal });
  if (!data.success || !Array.isArray(data.data?.items))
    throw new Error("Homepage cities unavailable");
  return data.data.items;
}

export async function getHomepageSocial(signal) {
  const { data } = await publicApi.get("/homepage/social", { signal });
  if (!data.success || !data.data) throw new Error("Homepage social content unavailable");
  return data.data;
}

export async function getHomepageFeatured(signal) {
  const { data } = await publicApi.get("/homepage/featured", { signal });
  if (!data.success || !data.data) throw new Error("Featured content unavailable");
  return data.data;
}
