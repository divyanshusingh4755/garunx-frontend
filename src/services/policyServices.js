import axiosInstance from "../api/axiosInstance";
import { POLICY_ENDPOINTS } from "../api/endpoints/policy";
import {
  checkLatest,
  editable,
  reviewable,
  publishable,
  conflict,
  policyId,
} from "../pages/Policy/policyLifecycle.mjs";

export async function fetchPolicies(params = {}) {
  return (await axiosInstance.get(POLICY_ENDPOINTS.GET_ALL_POLICIES, { params })).data;
}
export async function createPolicy({ type, userType, title, content }) {
  return (
    await axiosInstance.post(POLICY_ENDPOINTS.CREATE_POLICY, { type, userType, title, content })
  ).data;
}
export async function updatePolicy(snapshot, { title, content }) {
  await checkLatest(fetchPolicies, snapshot, editable);
  return (
    await axiosInstance.put(POLICY_ENDPOINTS.UPDATE_POLICY(policyId(snapshot)), { title, content })
  ).data;
}
export async function reviewPolicy(snapshot) {
  await checkLatest(fetchPolicies, snapshot, reviewable);
  return (
    await axiosInstance.patch(POLICY_ENDPOINTS.REVIEW_POLICY(policyId(snapshot)), {
      expectedRevision: snapshot.revision,
    })
  ).data;
}
export async function publishPolicy(snapshot) {
  const { group } = await checkLatest(fetchPolicies, snapshot, publishable);
  if (
    group.some(
      (p) =>
        Number(p.version) >= Number(snapshot.version) &&
        ["PUBLISHED", "ARCHIVED"].includes(p.lifecycleStatus),
    )
  )
    throw conflict("A newer or equal version is already published. Refresh version history.");
  return (
    await axiosInstance.patch(POLICY_ENDPOINTS.UPDATE_POLICY_STATUS(policyId(snapshot)), {
      isActive: true,
    })
  ).data;
}
