import axios from "../api/axiosInstance";
const base = "/system-health/payment-reconciliation/incidents";
export function incidentDomain(item) {
  if (Boolean(item?.bookingId) === Boolean(item?.researchRequestId)) return null;
  return item.bookingId ? "booking" : "research";
}
export function incidentPayload(item, action, reason) {
  const domain = incidentDomain(item);
  if (!domain || item.status !== "OPEN" || !/^[a-f0-9]{64}$/.test(item._id))
    throw new Error("This incident cannot be resolved.");
  if (!["APPLY_PAYMENT", "RECORD_GATEWAY_REFUND"].includes(action))
    throw new Error("Select a resolution.");
  const value = typeof reason === "string" ? reason.trim() : "";
  if (value.length < 3 || value.length > 500) throw new Error("Reason must be 3–500 characters.");
  return { domain, body: { action, reason: value } };
}
export async function fetchPaymentIncidents(status, page, limit = 17) {
  const { data } = await axios.get(base, { params: { status, page, limit } });
  if (
    data.success !== true ||
    !Array.isArray(data.data?.items) ||
    !Number.isSafeInteger(data.data?.total)
  )
    throw new Error("Invalid payment incident response.");
  return data.data;
}
export async function resolvePaymentIncident(item, action, reason) {
  const { domain, body } = incidentPayload(item, action, reason);
  const { data } = await axios.post(`${base}/${item._id}/${domain}/resolve`, body);
  if (
    data.success !== true ||
    data.data?.status !== "RESOLVED" ||
    data.data?._id !== item._id ||
    data.data?.resolution?.action !== action
  )
    throw new Error("Resolution could not be confirmed. Refresh the records before retrying.");
  return data.data;
}
