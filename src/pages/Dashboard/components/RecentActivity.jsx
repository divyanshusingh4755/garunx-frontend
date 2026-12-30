import { createElement, useState } from "react";
import { isFeaturePathEnabled } from "../../../config/featureFlags";
import {
  Calendar,
  Users,
  UserCheck,
  CreditCard,
  RotateCcw,
  FileSearch,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { usePermission } from "../../../hooks/usePermission";

import { isRouteAllowed } from "../../../config/routeAccess";

import ActivityPanel from "./ActivityPanel";

import {
  formatActivityStatus,
  getActivityStatusTone,
  formatActivityDate,
  formatActivityAmount,
  formatAuditAction,
} from "../activityUtils";

import styles from "../dashboard.module.css";
import shell from "../dashboardShell.module.css";

const STATUS_CLASSES = {
  success: styles.activityStatusSuccess,
  warning: styles.activityStatusWarning,
  danger: styles.activityStatusDanger,
  info: styles.activityStatusInfo,
  neutral: styles.activityStatusNeutral,
};

function ActivityStatus({ status }) {
  const tone = getActivityStatusTone(status);

  return (
    <span className={`${styles.activityStatus} ` + STATUS_CLASSES[tone]}>
      {formatActivityStatus(status)}
    </span>
  );
}

function ActivityItem({ icon, title, subtitle, description, date, status, amount }) {
  return (
    <>
      <div className={styles.activityItemIcon}>
        {createElement(icon, { size: 18 })}
      </div>

      <div className={styles.activityItemContent}>
        <strong className={styles.activityItemTitle} title={title}>
          {title}
        </strong>

        {subtitle && <span className={styles.activityItemSubtitle}>{subtitle}</span>}

        {description && <span className={styles.activityItemDescription}>{description}</span>}

        <span className={styles.activityItemDate}>{formatActivityDate(date)}</span>
      </div>

      <div className={styles.activityItemRight}>
        {amount !== undefined && <strong className={styles.activityAmount}>{amount}</strong>}

        {status && <ActivityStatus status={status} />}
      </div>
    </>
  );
}

function BookingItem({ item }) {
  const services = Array.isArray(item.services) ? item.services.filter(Boolean) : [];

  const serviceLabel = services.length > 0 ? services.join(", ") : "Service unavailable";

  return (
    <ActivityItem
      icon={Calendar}
      title={item.bookingReference || "Booking"}
      subtitle={item.customerName || "Customer unavailable"}
      description={
        `${serviceLabel} · ` +
        `Coordinator: ${item.coordinatorName || "Not assigned"} · Payment: ${formatActivityStatus(
          item.paymentStatus,
        )}`
      }
      date={item.createdAt}
      status={item.status}
    />
  );
}

function UserItem({ item, coordinator = false }) {
  const approvalStatus = item.coordinatorProfile?.approvalStatus;

  const accountStatus =
    typeof item.isActive === "boolean" ? (item.isActive ? "ACTIVE" : "INACTIVE") : "UNKNOWN";

  return (
    <ActivityItem
      icon={coordinator ? UserCheck : UserRound}
      title={item.fullName || "Name unavailable"}
      subtitle={item.userReference || (coordinator ? "Coordinator" : "Customer")}
      description={coordinator ? `Approval: ${formatActivityStatus(approvalStatus)}` : undefined}
      date={item.createdAt}
      status={accountStatus}
    />
  );
}

function PaymentItem({ item }) {
  return (
    <ActivityItem
      icon={CreditCard}
      title={item.bookingReference || "Booking payment"}
      subtitle={
        item.paymentMethod ? formatActivityStatus(item.paymentMethod) : "Payment method unavailable"
      }
      date={item.paidAt}
      status={item.status}
      amount={formatActivityAmount(item.amount, item.currency)}
    />
  );
}

function RefundItem({ item }) {
  return (
    <ActivityItem
      icon={RotateCcw}
      title={item.refundId || "Booking refund"}
      subtitle={item.bookingReference}
      description={`Destination: ${formatActivityStatus(item.destination)}`}
      date={item.refundedAt}
      amount={formatActivityAmount(item.amount, item.currency)}
    />
  );
}

function ResearchItem({ item }) {
  return (
    <ActivityItem
      icon={FileSearch}
      title={`Research #${String(item._id).slice(-8).toUpperCase()}`}
      subtitle={formatActivityStatus(item.relationshipToMember)}
      description={`Payment: ${formatActivityStatus(item.payment?.status)}`}
      date={item.createdAt}
      status={item.status}
    />
  );
}

function AuditItem({ item }) {
  return (
    <ActivityItem
      icon={ShieldCheck}
      title={formatAuditAction(item.action)}
      subtitle={`${formatActivityStatus(item.resourceType)} · ${item.actorRole}`}
      date={item.occurredAt}
      status={item.outcome}
    />
  );
}

export default function RecentActivity({ query }) {
  const access = usePermission();

  const { isReady, canAccess } = access;

  const data = query.data;

  const isLoading = query.isPending && !query.isError;

  const isStale = query.isError && Boolean(data);

  const commonProps = {
    isLoading,
    isStale,
  };

  const allowedPath = (path) => (isRouteAllowed(path, access) ? path : undefined);

  const detailPath = (routePattern, actualPath) =>
    isRouteAllowed(routePattern, access) ? actualPath : undefined;

  const panels = [
    {
      key: "bookings",

      permission: "booking.read",

      title: "Recent Bookings",

      subtitle: "Latest created bookings",

      icon: Calendar,

      viewAllPath: allowedPath("/bookings"),

      getItemPath: (item) => detailPath("/booking/:id", `/booking/${item._id}`),

      renderItem: (item) => <BookingItem item={item} />,
    },
    {
      key: "customers",

      permission: "user.read",

      title: "Recent Customers",

      subtitle: "Latest registered customers",

      icon: Users,

      viewAllPath: allowedPath("/users"),

      getItemPath: (item) => detailPath("/users/:id", `/users/${item._id}`),

      renderItem: (item) => <UserItem item={item} />,
    },
    {
      key: "coordinators",

      permission: "coordinator.read",

      title: "Recent Coordinators",

      subtitle: "Latest coordinator registrations",

      icon: UserCheck,

      viewAllPath: allowedPath("/coordinators"),

      getItemPath: (item) => detailPath("/coordinators/:id", `/coordinators/${item._id}`),

      renderItem: (item) => <UserItem item={item} coordinator />,
    },
    {
      key: "payments",

      permission: "finance.overview_read",

      title: "Recent Booking Payments",

      subtitle: "Latest recorded booking collections",

      icon: CreditCard,

      viewAllPath: allowedPath("/payments/bookings"),

      getItemPath: () => allowedPath("/payments/bookings"),

      renderItem: (item) => <PaymentItem item={item} />,
    },
    {
      key: "refunds",

      permission: "finance.refund_read",

      title: "Recent Booking Refunds",

      subtitle: "Latest recorded wallet refunds",

      icon: RotateCcw,

      viewAllPath: allowedPath("/payments/refunds"),

      getItemKey: (item) => item.refundId,

      getItemPath: (item) =>
        item.refundId
          ? detailPath(
              "/payments/refunds/:id",
              `/payments/refunds/${encodeURIComponent(item.refundId)}`,
            )
          : undefined,

      renderItem: (item) => <RefundItem item={item} />,
    },
    {
      key: "research",

      permission: "family_research.read",

      title: "Recent Research Requests",

      subtitle: "Latest family research requests",

      icon: FileSearch,

      viewAllPath: allowedPath("/family-tree/research-requests"),

      getItemPath: (item) =>
        detailPath(
          "/family-tree/research-requests/:requestId",
          `/family-tree/research-requests/${item._id}`,
        ),

      renderItem: (item) => <ResearchItem item={item} />,
    },
    {
      key: "audit",

      permission: "audit.read",

      title: "Administrative Activity",

      subtitle: "Latest recorded administrative actions",

      icon: ShieldCheck,

      viewAllPath: allowedPath("/audit-logs"),

      getItemPath: (item) => detailPath("/audit-logs/:id", `/audit-logs/${item._id}`),

      renderItem: (item) => <AuditItem item={item} />,
    },
  ];

  const visiblePanels = panels.filter(
    (panel) =>
      isReady &&
      canAccess(panel.permission) &&
      (panel.key !== "audit" || isFeaturePathEnabled("/audit-logs")) &&
      data?.[panel.key]?.status !== "forbidden",
  );

  const [selected, setSelected] = useState("bookings");
  const active = visiblePanels.find((panel) => panel.key === selected) || visiblePanels[0];
  if (visiblePanels.length === 0) {
    return null;
  }

  return (
    <section className={styles.recentActivitySection} aria-label="Recent platform activity">
      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 className={styles.panelTitle}>Recent Activity</h2>

          <p className={styles.panelSubtitle}>
            Latest bookings, registrations, payments and administrative actions
          </p>
        </div>
      </div>

      <nav className={shell.subnav} aria-label="Activity categories">
        {visiblePanels.map((panel) => (
          <button
            type="button"
            key={panel.key}
            aria-pressed={active.key === panel.key}
            onClick={() => setSelected(panel.key)}
          >
            {panel.title.replace(/^Recent /, "")}
          </button>
        ))}
      </nav>
      <ActivityPanel {...active} {...commonProps} section={data?.[active.key]} />
    </section>
  );
}
