const BASE_PATH = "/family-tree";

const FAMILY_TREE_ENDPOINTS = {
    GET_ALL_TREES: `${BASE_PATH}/admin/trees`,
    GET_LINKED_USERS: (ownerId) => `${BASE_PATH}/admin/trees/${ownerId}/linked-users`,
    GET_MEMBERS: (ownerId) => `${BASE_PATH}/users/${ownerId}/get-members`,
    GET_MEMBER_BY_ID: (ownerId, memberId) => `${BASE_PATH}/users/${ownerId}/get-member/${memberId}`,
};

export default FAMILY_TREE_ENDPOINTS;
