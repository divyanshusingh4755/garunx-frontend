export const DASHBOARD_TIMEZONE = "Asia/Kolkata";

export const DASHBOARD_PERIODS = [
  { value: "today", label: "Today" },
  { value: "7_days", label: "Last 7 days" },
  { value: "30_days", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "this_year", label: "This year" },
  { value: "custom", label: "Custom date range" },
];

export const DEFAULT_DASHBOARD_PERIOD = "30_days";

export const MAX_DASHBOARD_RANGE_DAYS = 366;

const DAY_MS = 86400000;

const IST_OFFSET_MS = 330 * 60000;

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: DASHBOARD_TIMEZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function getISTToday(now = new Date()) {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function parseDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Invalid date format");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Invalid calendar date");
  }

  return date;
}

export function addCalendarDays(value, days) {
  const date = parseDateKey(value);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

export function getCalendarDayCount(startDate, endDate) {
  return (parseDateKey(endDate).getTime() - parseDateKey(startDate).getTime()) / DAY_MS + 1;
}

export function validateDashboardRange(startDate, endDate, now = new Date()) {
  try {
    const days = getCalendarDayCount(startDate, endDate);

    if (days < 1) {
      return {
        valid: false,
        message: "Start date must not be after end date.",
      };
    }

    if (days > MAX_DASHBOARD_RANGE_DAYS) {
      return {
        valid: false,
        message: "Date range cannot exceed 366 days.",
      };
    }

    if (endDate > getISTToday(now)) {
      return {
        valid: false,
        message: "End date cannot be in the future.",
      };
    }

    return {
      valid: true,
      days,
    };
  } catch {
    return {
      valid: false,
      message: "Please select valid dates.",
    };
  }
}

export function getDashboardDateRange(
  period = DEFAULT_DASHBOARD_PERIOD,
  customRange = {},
  now = new Date(),
) {
  const today = getISTToday(now);

  let startDate;
  let endDate = today;

  switch (period) {
    case "today":
      startDate = today;
      break;

    case "7_days":
      startDate = addCalendarDays(today, -6);
      break;

    case "30_days":
      startDate = addCalendarDays(today, -29);
      break;

    case "this_month":
      startDate = `${today.slice(0, 7)}-01`;
      break;

    case "this_year":
      startDate = `${today.slice(0, 4)}-01-01`;
      break;

    case "custom":
      startDate = customRange.startDate;
      endDate = customRange.endDate;
      break;

    default:
      throw new Error("Unsupported dashboard period");
  }

  const validation = validateDashboardRange(startDate, endDate, now);

  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const fromDate = new Date(`${startDate}T00:00:00.000+05:30`);

  const toDate = new Date(`${endDate}T23:59:59.999+05:30`);

  return {
    period,
    startDate,
    endDate,
    fromDate: fromDate.toISOString(),
    toDate: toDate.toISOString(),
    days: validation.days,
    timezone: DASHBOARD_TIMEZONE,
    label: `${dateFormatter.format(fromDate)} – ` + dateFormatter.format(toDate),
  };
}
