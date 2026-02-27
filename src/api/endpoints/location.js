export const API_ENDPOINTS = {
  UPLOAD_IMAGE: "/auth/upload-single",
  CREATE_LOCATION: "/location/create-location",
  GET_ALL_LOCATIONS: "/location/get-all-location",
  UPDATE_LOCATION: (id) => `/location/update-location/${id}`,
  DELETE_LOCATION: (id) => `/location/${id}`,
};
