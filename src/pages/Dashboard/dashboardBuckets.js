import { addCalendarDays, getCalendarDayCount } from "./dashboardFilters";

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
});

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  month: "short",
  year: "numeric",
});

function getMonthEnd(dateKey) {
  const [year, month] = dateKey.split("-").map(Number);

  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function getEarlierDate(a, b) {
  return a < b ? a : b;
}

function createBucket(startDate, endDate, granularity) {
  const fromDate = new Date(`${startDate}T00:00:00.000+05:30`);

  const toDate = new Date(`${endDate}T23:59:59.999+05:30`);

  let label;

  if (granularity === "month") {
    label = monthFormatter.format(fromDate);
  } else if (startDate === endDate) {
    label = dayFormatter.format(fromDate);
  } else {
    label = `${dayFormatter.format(fromDate)} – ` + dayFormatter.format(toDate);
  }

  return {
    label,
    fromDate: fromDate.toISOString(),
    toDate: toDate.toISOString(),
  };
}

export function buildDashboardBookingBuckets(range) {
  const { startDate, endDate } = range;

  const days = getCalendarDayCount(startDate, endDate);

  if (days < 1 || days > 366) {
    throw new Error("Unsupported booking analytics date range");
  }

  const granularity = days <= 31 ? "day" : days <= 217 ? "week" : "month";

  const buckets = [];

  let cursor = startDate;

  while (cursor <= endDate) {
    let bucketEnd;

    switch (granularity) {
      case "day":
        bucketEnd = cursor;
        break;

      case "week":
        bucketEnd = getEarlierDate(addCalendarDays(cursor, 6), endDate);
        break;

      default:
        bucketEnd = getEarlierDate(getMonthEnd(cursor), endDate);
    }

    buckets.push(createBucket(cursor, bucketEnd, granularity));

    cursor = addCalendarDays(bucketEnd, 1);
  }

  if (buckets.length > 31) {
    throw new Error("Booking analytics supports at most 31 buckets");
  }

  return buckets;
}
