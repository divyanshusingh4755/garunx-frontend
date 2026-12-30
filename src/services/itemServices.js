import axiosInstance from "../api/axiosInstance";

export const fetchItems = async (params = {}) => {
  const response = await axiosInstance.get("/component-item", { params });
  return response.data;
};

export const createItem = async (data) => {
  const response = await axiosInstance.post("/component-item", data);
  return response.data;
};

export const updateItem = async (id, data) => {
  const { _id, __v, createdAt: _createdAt, updatedAt: _updatedAt, ...restOfData } = data;
  const response = await axiosInstance.put(`/component-item/${id}`, restOfData);
  return response.data;
};

export const deleteItem = async (id) => {
  const response = await axiosInstance.delete(`/component-item/${id}`);
  return response.data;
};

export const toggleItemStatus = async (id, currentStatus) => {
  const newStatus = !currentStatus;
  const response = await axiosInstance.patch(`/component-item/${id}/status`, {
    isActive: newStatus,
  });
  return response.data;
};

export const fetchAdminItems = async (params = {}) =>
  (await axiosInstance.get("/component-item/admin", { params })).data;
