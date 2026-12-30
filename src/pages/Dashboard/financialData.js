const DAY_MS = 86400000;

export const FINANCIAL_PERIODS = [
  {
    value: "this_month",
    label: "This Month",
  },
  {
    value: "last_month",
    label: "Last Month",
  },
  {
    value: "6_months",
    label: "Last 6 Months",
  },
  {
    value: "12_months",
    label: "Last 12 Months",
  },
];

function getISTToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type) => Number(parts.find((part) => part.type === type)?.value);

  return new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

export function getFinancialPeriod(period = "6_months") {
  const today = getISTToday();

  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();

  let startDate;
  let endDate = today;

  switch (period) {
    case "this_month":
      startDate = new Date(Date.UTC(year, month, 1));
      break;

    case "last_month":
      startDate = new Date(Date.UTC(year, month - 1, 1));

      endDate = new Date(Date.UTC(year, month, 1) - DAY_MS);
      break;

    case "12_months":
      startDate = new Date(Date.UTC(year, month - 11, 1));
      break;

    case "6_months":
    default:
      startDate = new Date(Date.UTC(year, month - 5, 1));
      break;
  }

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}

function toNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function sum(rows, key) {
  return roundMoney(rows.reduce((total, row) => total + toNumber(row[key]), 0));
}

export function buildFinancialMetrics(data) {
  if (!data) {
    return null;
  }

  const payments = sum(data.payments, "paid");

  const refunds = sum(data.refunds, "amount");

  const missingPaidAmounts = sum(data.payments, "missingPaid");

  const customerWallets = data.wallets.filter((row) => row._id === "USER");

  const coordinatorWallets = data.wallets.filter((row) => row._id === "COORDINATOR");

  const earningCredits = data.ledger.filter(
    (row) => row._id?.type === "COORDINATOR_EARNING" && row._id?.direction === "CREDIT",
  );

  const familyResearchRefunds = data.ledger.filter(
    (row) => row._id?.type === "FAMILY_RESEARCH_REFUND" && row._id?.direction === "CREDIT",
  );

  return {
    payments: missingPaidAmounts > 0 ? undefined : payments,

    refunds,

    netCollections: missingPaidAmounts > 0 ? undefined : roundMoney(payments - refunds),

    missingPaidAmounts,

    paidBookingCount: sum(data.payments, "count"),

    commissionSnapshot: sum(data.payments, "commissionSnapshot"),

    coordinatorPayableSnapshot: sum(data.payments, "coordinatorSnapshot"),

    coordinatorEarnings: sum(earningCredits, "amount"),

    taxSnapshot: sum(data.payments, "taxSnapshot"),

    discounts: sum(data.payments, "discount"),

    customerAvailableBalance: sum(customerWallets, "available"),

    coordinatorAvailableBalance: sum(coordinatorWallets, "available"),

    reservedBalance: sum(data.wallets, "reserved"),

    totalWalletBalance: roundMoney(sum(data.wallets, "available") + sum(data.wallets, "reserved")),

    pendingWithdrawals: sum(
      data.withdrawals.filter((row) => row._id === "PENDING"),
      "amount",
    ),

    openWithdrawals: sum(data.withdrawals, "amount"),

    openWithdrawalCount: sum(data.withdrawals, "count"),

    paidWithdrawals: sum(data.paidWithdrawals, "amount"),

    familyResearchRefunds: sum(familyResearchRefunds, "amount"),

    walletMismatchCount: toNumber(data.walletBalanceMismatchCount),
  };
}

export function buildFinancialTrends(data, period) {
  if (!data) {
    return [];
  }

  const payments = new Map(data.payments.map((row) => [row._id, row]));

  const refunds = new Map(data.refunds.map((row) => [row._id, row]));

  const withdrawals = new Map(data.paidWithdrawals.map((row) => [row._id, row]));

  const cursor = new Date(`${period.startDate.slice(0, 7)}-01T00:00:00.000Z`);

  const lastMonth = period.endDate.slice(0, 7);

  const formatter = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });

  const result = [];

  while (cursor.toISOString().slice(0, 7) <= lastMonth) {
    const key = cursor.toISOString().slice(0, 7);

    const payment = payments.get(key);

    const paid = toNumber(payment?.paid);

    const refunded = toNumber(refunds.get(key)?.amount);

    const incomplete = toNumber(payment?.missingPaid) > 0;

    result.push({
      key,
      label: formatter.format(cursor),

      payments: incomplete ? null : paid,

      refunds: refunded,

      netCollections: incomplete ? null : roundMoney(paid - refunded),

      paidWithdrawals: toNumber(withdrawals.get(key)?.amount),
    });

    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return result;
}

export const financialCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function getFinancialRangeMonths(range) {
  const months = [];

  const start = new Date(`${range.startDate.slice(0, 7)}-01T00:00:00Z`);

  const end = new Date(`${range.endDate.slice(0, 7)}-01T00:00:00Z`);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  });

  const cursor = new Date(start);

  while (cursor <= end) {
    months.push({
      key: cursor.toISOString().slice(0, 7),
      label: formatter.format(cursor),
    });

    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return months;
}
