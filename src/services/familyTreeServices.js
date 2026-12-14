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
    const response = await axiosInstance.get(FAMILY_TREE_ENDPOINTS.GET_MEMBER_BY_ID(ownerId, memberId));
    return response.data;
};
