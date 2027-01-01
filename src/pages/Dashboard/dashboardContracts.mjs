// Only counters the UI is authorized to display can affect its health state.
export function normalizeActionCounts(rows, keys = []) {
  return [...new Set(keys)].map((key) => {
    const matches = rows.filter((item) => item?.key === key);
    const item = matches[0];
    if (
      matches.length === 1 &&
      item.status === "success" &&
      Number.isSafeInteger(item.count) &&
      item.count >= 0
    )
      return { key, status: "success", count: item.count };
    return { key, status: "error", count: null };
  });
}
const count = (v) => Number.isSafeInteger(v) && v >= 0;
function paise(v) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  const amount = Math.round(v * 100);
  return Number.isSafeInteger(amount) && Math.abs(v * 100 - amount) < 0.00001 ? amount : null;
}
export function readBookingFinancials(section) {
  const d = section?.data;
  const unavailable = {
    status: "unavailable",
    grossCapturedAmount: null,
    successfulRefundAmount: null,
    netRevenueAfterRefunds: null,
    capturedBookingCount: null,
    invalidPaymentCount: null,
  };
  if (
    section?.status !== "success" ||
    d?.currency !== "INR" ||
    !count(d.capturedBookingCount) ||
    !count(d.invalidPaymentCount) ||
    d.invalidPaymentCount > d.capturedBookingCount
  )
    return unavailable;
  const { capturedBookingCount, invalidPaymentCount } = d;
  if (
    d.status === "incomplete" &&
    [d.grossCapturedAmount, d.successfulRefundAmount, d.netRevenueAfterRefunds].every(
      (v) => v === null,
    )
  )
    return { ...unavailable, status: "incomplete", capturedBookingCount, invalidPaymentCount };
  const [gross, refund, net] = [
    d.grossCapturedAmount,
    d.successfulRefundAmount,
    d.netRevenueAfterRefunds,
  ].map(paise);
  if (
    d.status !== "complete" ||
    invalidPaymentCount !== 0 ||
    [gross, refund, net].some((v) => v === null) ||
    gross - refund !== net
  )
    return unavailable;
  return { ...d, status: "complete" };
}
