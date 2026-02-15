const USER_ENDPOINTS = {
  GET_ALL_USERS: "/auth/get-all-user",
  ADD_USER: "/users/add",
  DELETE_USER: (id) => `/users/delete/${id}`,
  GET_USER_BY_ID: "/auth/get-user-by-id",
};

export default USER_ENDPOINTS;
