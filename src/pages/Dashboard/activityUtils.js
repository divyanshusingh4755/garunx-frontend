const SUCCESS_STATUSES = new Set([
  "ACTIVE",
  "APPROVED",
  "PAID",
  "COMPLETED",
  "CONFIRMED",
  "SUCCESS",
]);

const WARNING_STATUSES = new Set([
  "PENDING",
  "PENDING_PAYMENT",
  "ASSIGNMENT_PENDING",
  "PROCESSING",
  "REFUND_PENDING",
  "PARTIAL_REFUND",
]);

const ERROR_STATUSES = new Set([
  "FAILED",
  "FAILURE",
  "DENIED",
  "REJECTED",
  "CANCELLED",
  "EXPIRED",
  "INACTIVE",
  "REFUND_FAILED",
]);

const INFO_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS", "REFUNDED"]);

export function formatActivityStatus(status) {
  if (!status) {
    return "Unknown";
  }

  return String(status)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function getActivityStatusTone(status) {
  if (SUCCESS_STATUSES.has(status)) {
    return "success";
  }

  if (WARNING_STATUSES.has(status)) {
    return "warning";
  }

  if (ERROR_STATUSES.has(status)) {
    return "danger";
  }

  if (INFO_STATUSES.has(status)) {
    return "info";
  }

  return "neutral";
}

export function formatActivityDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function formatActivityAmount(amount, currency) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    return "—";
  }

  if (!currency) {
    return (
      new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 2,
      }).format(amount) + " (currency unavailable)"
    );
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatAuditAction(action) {
  return formatActivityStatus(String(action ?? "").replace(/[.:/]/g, " "));
}
