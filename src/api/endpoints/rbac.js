import axiosInstance from "../axiosInstance";

export async function getMyAccess(signal) {
  const { data } = await axiosInstance.get("/rbac/me/access", { signal, timeout: 20000 });
  const access = data?.data;
  if (
    data?.success !== true ||
    access?.role !== "ADMIN" ||
    typeof access.userId !== "string" ||
    typeof access.isSuperAdmin !== "boolean" ||
    !Array.isArray(access.capabilities) ||
    !access.capabilities.every((c) => typeof c === "string") ||
    !Array.isArray(access.permissions) ||
    !access.permissions.every((p) => typeof p === "string") ||
    !Array.isArray(access.roles)
  ) {
    throw new Error("Invalid authorization response");
  }
  return access;
}
