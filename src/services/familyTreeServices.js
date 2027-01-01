import axiosInstance from "../api/axiosInstance";
import FAMILY_TREE_ENDPOINTS from "../api/endpoints/familyTree";
export { fetchFamilyTree } from "./userServices";

export const fetchAllFamilyTrees = async (params = {}) => {
  const response = await axiosInstance.get(FAMILY_TREE_ENDPOINTS.GET_ALL_TREES, { params });
  return response.data;
};

export const fetchFamilyTreeLinkedUsers = async (ownerId) => {
  const response = await axiosInstance.get(FAMILY_TREE_ENDPOINTS.GET_LINKED_USERS(ownerId));
  return response.data;
};

export const fetchFamilyTreeMembers = async (ownerId, params = {}) => {
  const response = await axiosInstance.get(FAMILY_TREE_ENDPOINTS.GET_MEMBERS(ownerId), { params });
  return response.data;
};

export const fetchFamilyTreeMemberById = async (ownerId, memberId) => {
  const response = await axiosInstance.get(
    FAMILY_TREE_ENDPOINTS.GET_MEMBER_BY_ID(ownerId, memberId),
  );
  return response.data;
};

const ownerPath = (owner) => `/family-tree/users/${owner}`;
const validId = (id) => /^[a-f\d]{24}$/i.test(id || "");
export async function fetchTreeAdministration(owner, kind, params, memberId) {
  if (!validId(owner) || (memberId && !validId(memberId)))
    throw new Error("Invalid family tree or member.");
  const path =
    kind === "deleted"
      ? "get-deleted-members"
      : memberId
        ? `get-member/${memberId}/activities`
        : "activities";
  const { data } = await axiosInstance.get(`${ownerPath(owner)}/${path}`, { params });
  if (
    data.success !== true ||
    !Array.isArray(kind === "deleted" ? data.familyMembers : data.activities) ||
    !data.pagination
  )
    throw new Error("Invalid family tree response.");
  return data;
}
export async function mutateTreeMember(owner, memberId, action, body) {
  if (!validId(owner) || (action !== "add" && !validId(memberId)))
    throw new Error("Invalid family tree or member.");
  const base = ownerPath(owner);
  let response;
  switch (action) {
    case "add":
      response = await axiosInstance.post(`${base}/add-member`, body);
      break;
    case "edit":
      response = await axiosInstance.patch(`${base}/update-member/${memberId}`, body);
      break;
    case "delete":
    case "restore":
      if (
        typeof body.reason !== "string" ||
        body.reason.trim().length < 3 ||
        body.reason.length > 500
      )
        throw new Error("Provide a reason (3–500 characters).");
      response =
        action === "delete"
          ? await axiosInstance.delete(`${base}/delete-member/${memberId}`, { data: body })
          : await axiosInstance.patch(`${base}/restore-member/${memberId}`, body);
      break;
    case "link":
    case "unlink":
      if (!validId(body.relatedToMemberId) || body.relatedToMemberId === memberId)
        throw new Error("Select another member.");
      response =
        action === "link"
          ? await axiosInstance.post(`${base}/family-members/${memberId}/relationships`, body)
          : await axiosInstance.delete(
              `${base}/family-members/${memberId}/relationships/${body.relatedToMemberId}`,
              { data: { relationshipToMember: body.relationshipToMember } },
            );
      break;
    default:
      throw new Error("Unsupported operation.");
  }
  if (response.data?.success !== true)
    throw new Error(response.data?.message || "Operation could not be confirmed.");
  if (
    action === "add" &&
    !validId(response.data?.familyMember?._id || response.data?.familyMember?.id)
  )
    throw new Error("Creation could not be confirmed.");
  return response.data;
}

// Existing shared image endpoint; the returned storage URL is saved with the member.
export async function uploadFamilyMemberImage(file) {
  const body = new FormData();
  body.append("image", file);
  const { data } = await axiosInstance.post("/auth/upload-single", body);
  if (data?.success !== true || typeof data.url !== "string" || !/^https?:\/\//i.test(data.url)) {
    throw new Error("Image upload did not return a valid image URL.");
  }
  return data.url;
}
