import {
  Users,
  UserCheck,
  CalendarCheck,
  IndianRupee,
  Clock,
  Search,
  Network,
  MessageSquare,
  Star,
} from "lucide-react";

import { usePermission } from "../../../hooks/usePermission";

import MetricCard from "./MetricCard";
import shell from "../dashboardShell.module.css";

const METRICS = [
  {
    key: "totalUsers",
    label: "Total Users",
    section: "users",
    field: "total",
    permission: "user.read",
    subtitle: "Registered customers",
    icon: Users,
    variant: "iconUsers",
  },
  {
    key: "totalCoordinators",
    label: "Total Coordinators",
    section: "coordinators",
    field: "total",
    permission: "coordinator.read",
    subtitle: "Registered coordinator accounts",
    icon: UserCheck,
    variant: "iconCoordinators",
  },
  {
    key: "totalBookings",
    label: "Total Bookings",
    section: "bookings",
    field: "total",
    permission: "booking.read",
    subtitle: "All current booking records",
    icon: CalendarCheck,
    variant: "iconBookings",
  },
  {
    key: "bookingValue",
    label: "Paid booking value",
    section: "bookings",
    field: "fullyPaidBookingValue",
    permission: "booking.read",
    subtitle: "Fully paid bookings",
    icon: IndianRupee,
    variant: "iconRevenue",
    currency: true,
  },
  {
    key: "pendingBookings",
    label: "Pending Bookings",
    section: "bookings",
    field: "pending",
    permission: "booking.read",
    subtitle: "Awaiting payment or assignment",
    icon: Clock,
    variant: "iconPending",
  },
  {
    key: "activeResearch",
    label: "Active Research",
    section: "research",
    field: "active",
    permission: "family_research.read",
    subtitle: "Pending payment or in progress",
    icon: Search,
    variant: "iconCoordinators",
  },
  {
    key: "familyTrees",
    label: "Total Family Trees",
    section: "familyTrees",
    field: "total",
    permission: "family_tree.read_any",
    subtitle: "Owners with active SELF records",
    icon: Network,
    variant: "iconBookings",
  },
  {
    key: "activeQueries",
    label: "Active Queries",
    section: "queries",
    field: "active",
    permission: "user_query.read",
    subtitle: "Pending and ongoing tickets",
    icon: MessageSquare,
    variant: "iconReview",
  },
  {
    key: "totalReviews",
    label: "Total Reviews",
    section: "reviews",
    field: "total",
    permission: "review.read_all",
    subtitle: "Customer and coordinator feedback",
    icon: Star,
    variant: "iconReview",
  },
];

export default function SummaryCards({ query }) {
  const { isReady, canAccess } = usePermission();

  if (!isReady) {
    return null;
  }

  const visibleMetrics = METRICS.filter((metric) => canAccess(metric.permission));

  if (visibleMetrics.length === 0) {
    return null;
  }

  const summary = query.data?.data;

  const primaryKeys = ["totalBookings", "bookingValue", "totalUsers", "totalCoordinators"];
  const primary = primaryKeys
    .map((key) => visibleMetrics.find((metric) => metric.key === key))
    .filter(Boolean);
  const secondary = visibleMetrics.filter((metric) => !primaryKeys.includes(metric.key));
  const renderMetric = (metric) => {
    const section = summary?.[metric.section];

    const sectionFailed = section?.status === "error";

    const value = section?.status === "success" ? section.data?.[metric.field] : undefined;

    return (
      <MetricCard
        key={metric.key}
        label={metric.label}
        value={value}
        subtitle={metric.subtitle}
        icon={metric.icon}
        variant={metric.variant}
        currency={metric.currency}
        isLoading={query.isPending && !query.isError}
        isError={query.isError || sectionFailed}
        isStale={query.isError && value !== undefined}
      />
    );
  };
  return (
    <section className={shell.overview} aria-label="Platform overview">
      <div className={shell.sectionHeader}>
        <div>
          <h2>Platform overview</h2>
          <p>Current totals across your accessible modules</p>
        </div>
      </div>
      {primary.length > 0 && (
        <div className={shell.primaryMetrics}>{primary.map(renderMetric)}</div>
      )}
      {secondary.length > 0 && (
        <div className={shell.secondaryMetrics}>{secondary.map(renderMetric)}</div>
      )}
    </section>
  );
}
