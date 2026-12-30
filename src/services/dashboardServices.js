import axiosInstance from "../api/axiosInstance";

export async function fetchDashboardSummary(signal) {
  const response = await axiosInstance.get("/dashboard/summary", { signal });

  const result = response.data;

  if (result?.success !== true || !result.data || typeof result.data !== "object") {
    throw new Error("Invalid dashboard summary response");
  }

  return result;
}

export async function fetchDashboardBookingAnalytics(buckets, signal) {
  const response = await axiosInstance.get("/dashboard/bookings", {
    params: {
      buckets: JSON.stringify(buckets),
    },

    signal,
  });

  const result = response.data;

  const data = result?.data;

  if (
    result?.success !== true ||
    !data?.summary ||
    !Array.isArray(data.trends) ||
    !Array.isArray(data.bookingStatuses) ||
    !Array.isArray(data.paymentStatuses)
  ) {
    throw new Error("Invalid booking analytics response");
  }

  return data;
}

export async function fetchDashboardFinancialAnalytics(range, signal) {
  const response = await axiosInstance.get("/booking/admin/finance-overview", {
    params: {
      startDate: range.startDate,
      endDate: range.endDate,
    },

    signal,

    timeout: 40000,
  });

  const result = response.data;
  const data = result?.data;

  const requiredArrays = [
    "payments",
    "refunds",
    "wallets",
    "withdrawals",
    "paidWithdrawals",
    "ledger",
  ];

  if (
    result?.success !== true ||
    !data ||
    requiredArrays.some((key) => !Array.isArray(data[key]))
  ) {
    throw new Error("Invalid financial analytics response");
  }

  return data;
}

export async function fetchDashboardActions(signal) {
  const response = await axiosInstance.get("/dashboard/actions", {
    signal,
    timeout: 30000,
  });

  const result = response.data;

  if (result?.success !== true || !Array.isArray(result.data)) {
    throw new Error("Invalid dashboard actions response");
  }

  const isValid = result.data.every(
    (item) =>
      typeof item.key === "string" &&
      ((item.status === "success" && Number.isSafeInteger(item.count) && item.count >= 0) ||
        (item.status === "error" && item.count === null)),
  );

  if (!isValid) {
    throw new Error("Invalid dashboard action counts");
  }

  return result;
}

export async function fetchDashboardCoordinatorAnalytics(signal) {
  const response = await axiosInstance.get("/dashboard/coordinators", {
    signal,
    timeout: 40000,
  });

  const result = response.data;

  const data = result?.data;

  const requiredArrays = [
    "approvalStatuses",
    "availabilityStatuses",
    "identityStatuses",
    "bankStatuses",
    "topRated",
  ];

  if (
    result?.success !== true ||
    !data?.summary ||
    requiredArrays.some((key) => !Array.isArray(data[key]))
  ) {
    throw new Error("Invalid coordinator analytics response");
  }

  return data;
}

export async function fetchDashboardFamilyAnalytics(signal) {
  const response = await axiosInstance.get("/dashboard/family", {
    signal,
    timeout: 30000,
  });

  const result = response.data;
  const data = result?.data;

  const sections = ["trees", "accessRequests", "research", "researchFinance"];

  const validStatuses = ["success", "error", "forbidden"];

  if (
    result?.success !== true ||
    !data ||
    sections.some((key) => {
      const section = data[key];

      return (
        !section ||
        !validStatuses.includes(section.status) ||
        (section.status === "success" && !section.data) ||
        (section.status !== "success" && section.data !== null)
      );
    })
  ) {
    throw new Error("Invalid family analytics response");
  }

  return data;
}

export async function fetchDashboardRecentActivity(signal) {
  const response = await axiosInstance.get("/dashboard/activity", {
    signal,
    timeout: 30000,
  });

  const result = response.data;
  const data = result?.data;

  const sections = [
    "bookings",
    "customers",
    "coordinators",
    "payments",
    "refunds",
    "research",
    "audit",
  ];

  if (
    result?.success !== true ||
    !data ||
    sections.some((key) => {
      const section = data[key];

      if (!section) {
        return true;
      }

      if (section.status === "success") {
        return !Array.isArray(section.data);
      }

      return !["error", "forbidden"].includes(section.status) || section.data !== null;
    })
  ) {
    throw new Error("Invalid dashboard activity response");
  }

  return data;
}

export async function fetchDashboardEngagementAnalytics(signal) {
  const response = await axiosInstance.get("/dashboard/engagement", {
    signal,
    timeout: 30000,
  });

  const result = response.data;
  const data = result?.data;

  const sections = ["reviews", "queries", "referrals", "coupons", "couponPerformance"];

  if (
    result?.success !== true ||
    !data ||
    sections.some((key) => {
      const section = data[key];

      if (!section) {
        return true;
      }

      if (section.status === "success") {
        return (
          !section.data ||
          typeof section.data !== "object" ||
          Array.isArray(section.data) ||
          !section.data.summary
        );
      }

      return !["error", "forbidden"].includes(section.status) || section.data !== null;
    })
  ) {
    throw new Error("Invalid engagement analytics response");
  }

  return data;
}

export async function fetchDashboardCatalogueAnalytics(signal) {
  const response = await axiosInstance.get("/dashboard/catalogue", {
    signal,
    timeout: 40000,
  });

  const result = response.data;
  const data = result?.data;

  if (result?.success !== true || !data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid catalogue analytics response");
  }

  return data;
}
