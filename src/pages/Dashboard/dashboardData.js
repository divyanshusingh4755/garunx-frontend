// Dashboard-specific data adapters for the current backend response contracts.
export function requireCount(response, value) {
  if (response?.success !== true || !Number.isInteger(value) || value < 0) {
    throw new Error("Invalid dashboard count response");
  }
  return value;
}

export function readBookingStats(response) {
  const stats = response?.data;
  const totalBookings = requireCount(response, stats?.totalBookings);
  if (
    typeof stats.totalRevenue !== "number" ||
    !Number.isFinite(stats.totalRevenue) ||
    stats.totalRevenue < 0
  ) {
    throw new Error("Invalid booking revenue response");
  }
  return { totalBookings, totalRevenue: stats.totalRevenue };
}

export async function loadActiveQueries(fetchQueries) {
  // Backend supports one exact status filter per request. Top three from each
  // status are sufficient to choose the newest three across both statuses.
  const statuses = ["PENDING", "ONGOING"];
  const responses = await Promise.all(
    statuses.map((status) =>
      fetchQueries({
        page: 1,
        limit: 3,
        status,
        isDeleted: false,
        sortBy: "createdAt",
        sortOrder: "desc",
      }),
    ),
  );
  let total = 0;
  const items = [];
  responses.forEach((response, i) => {
    const count = requireCount(response, response.total);
    if (
      !Array.isArray(response.data) ||
      response.data.length !== Math.min(count, 3) ||
      response.data.some((item) => item?.status !== statuses[i])
    ) {
      throw new Error("Invalid active queries response");
    }
    total += count;
    items.push(...response.data);
  });
  const timestamp = (item) => Date.parse(item.createdAt) || 0;
  items.sort((a, b) => timestamp(b) - timestamp(a));
  return { total, items: items.slice(0, 3) };
}

// Build inclusive millisecond ranges using the browser's local calendar.
// Using ISO instants for both endpoints avoids UTC-day/local-day mismatch.
export function bookingBuckets(range, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const make = (label, start, next) => ({
    label,
    fromDate: start.toISOString(),
    toDate: new Date(next.getTime() - 1).toISOString(),
  });
  if (range === "monthly_comp") {
    return Array.from({ length: 7 }, (_, i) => {
      const start = new Date(year, month - 6 + i, 1);
      const next = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      return make(months[start.getMonth()], start, next);
    });
  }
  if (range === "this_month") {
    return [1, 8, 15, 22].map((startDay, i) =>
      make(
        "W" + (i + 1),
        new Date(year, month, startDay),
        i === 3 ? new Date(year, month + 1, 1) : new Date(year, month, startDay + 7),
      ),
    );
  }
  return Array.from({ length: 7 }, (_, i) => {
    const start = new Date(year, month, day - 6 + i);
    const next = new Date(year, month, day - 5 + i);
    return make(days[start.getDay()], start, next);
  });
}

export async function loadBookingTrends(buckets, fetchBookingCount) {
  const counts = await Promise.all(
    buckets.map(async ({ label, fromDate, toDate }) => {
      const response = await fetchBookingCount({ page: 1, limit: 1, fromDate, toDate });
      return { label, count: requireCount(response, response.total) };
    }),
  );
  const max = Math.max(1, ...counts.map((item) => item.count));
  const colors = ["#2563EB", "#E0E7FF", "#C7D2FE", "#3B82F6", "#BFDBFE", "#1D4ED8", "#60A5FA"];
  return counts.map((item, i) => ({
    ...item,
    height: (item.count / max) * 100,
    color: colors[i % colors.length],
    value: `${item.count.toLocaleString("en-IN")} bookings`,
  }));
}

export function formatMetric(query, select, currency = false) {
  if (query.data === undefined && query.isPending && !query.isError) return "...";
  const value = query.data === undefined ? undefined : select(query.data);
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return currency
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(value)
    : value.toLocaleString("en-IN");
}
