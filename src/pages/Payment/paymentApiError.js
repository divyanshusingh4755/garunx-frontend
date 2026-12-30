export function paymentApiError(error) {
  const status = error?.response?.status;
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT")
    return "Request timed out. Check backend availability and retry.";
  if (status === 401) return "Authentication required. Please sign in again.";
  if (status === 403) return "Access denied. Check your financial RBAC permissions.";
  if (status === 404)
    return "Endpoint or record not found. Check the configured backend and deployed version.";
  if (!error?.response && error?.request)
    return "Cannot reach the backend. Check the API URL, server and CORS configuration.";
  const message = error?.response?.data?.message;
  return typeof message === "string" ? message : "Unable to load financial records. Please retry.";
}
