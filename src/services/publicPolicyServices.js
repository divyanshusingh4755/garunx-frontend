import axios from "axios";
import { BASE_URL } from "../api/axiosInstance";
import { POLICY_ENDPOINTS } from "../api/endpoints/policy";

// Do not use the admin client's auth/refresh interceptors for public documents.
const publicApi = axios.create({ baseURL: BASE_URL, timeout: 15000, withCredentials: false });

export async function getPublicPolicy(type, signal, userType = "User") {
  const { data } = await publicApi.get(POLICY_ENDPOINTS.GET_BY_TYPE(type), {
    params: { userType },
    signal,
  });
  const policy = data?.data;
  if (
    !data?.success ||
    policy?.type !== type ||
    policy?.userType !== userType ||
    policy?.isActive === false ||
    typeof policy.title !== "string" ||
    !policy.title.trim() ||
    typeof policy.content !== "string" ||
    !policy.content.trim()
  ) {
    throw new Error("Invalid or unavailable policy content");
  }
  return policy;
}
