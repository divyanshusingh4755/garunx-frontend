import {
  Users,
  UserCheck,
  ShieldCheck,
  CalendarCheck,
  Zap,
  Star,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  MapPin,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { usePermission } from "../../../hooks/usePermission";

import MetricCard from "./MetricCard";

import StatusDistribution from "./StatusDistribution";

import styles from "../dashboard.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN");

function formatNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? numberFormatter.format(value) : "—";
}

function CoordinatorTable({ title, subtitle, columns, rows = [], emptyMessage }) {
  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>{title}</h3>

          <p className={styles.panelSubtitle}>{subtitle}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className={styles.panelMessage}>{emptyMessage}</p>
      ) : (
        <div className={styles.coordinatorTableScroll}>
          <table data-admin-table className={styles.coordinatorTable}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {column.render ? column.render(row) : (row[column.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function CoordinatorName({ row }) {
  return (
    <div className={styles.coordinatorName}>
      <strong>{row.fullName || "Unknown coordinator"}</strong>

      <span>{row.userReference || "—"}</span>
    </div>
  );
}

function LocationCoverage({ data }) {
  const locations = data?.topLocations ?? [];

  const maximum = Math.max(1, ...locations.map((location) => location.count));

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>Serviceable Location Coverage</h3>

          <p className={styles.panelSubtitle}>Active approved coordinators by active location</p>
        </div>

        <MapPin size={18} />
      </div>

      <div className={styles.coordinatorCoverageTotal}>
        <strong>{formatNumber(data?.coveredLocations)}</strong>

        <span>Covered locations</span>
      </div>

      {locations.length === 0 ? (
        <p className={styles.panelMessage}>No serviceable location coverage.</p>
      ) : (
        <div className={styles.coordinatorCoverageList}>
          {locations.map((location) => (
            <div key={location._id} className={styles.coordinatorCoverageItem}>
              <div className={styles.coordinatorCoverageLabel}>
                <span>{location.name || "Unnamed location"}</span>

                <strong>{formatNumber(location.count)}</strong>
              </div>

              <div className={styles.coordinatorCoverageTrack}>
                <div
                  className={styles.coordinatorCoverageFill}
                  style={{
                    width: `${(location.count / maximum) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <p className={styles.coordinatorFootnote}>
        Showing up to 10 locations. Coordinators may serve multiple locations.
      </p>
    </section>
  );
}

export default function CoordinatorAnalytics({ query }) {
  const navigate = useNavigate();

  const { isReady, canAccess } = usePermission();

  const canReadCoordinators = isReady && canAccess("coordinator.read");

  const canReadBookings = isReady && canAccess("booking.read");

  const canReadLocations = isReady && canAccess("location.read");

  if (!canReadCoordinators) {
    return null;
  }

  const data = query.data;

  const summary = data?.summary;

  const hasData = Boolean(data);

  const isLoading = query.isPending && !query.isError;

  const metricProps = {
    isLoading,

    isError: query.isError,

    isStale: query.isError && hasData,
  };

  const performance =
    canReadBookings && data?.performance?.status === "success" ? data.performance.data : null;

  const coverage =
    canReadLocations && data?.coverage?.status === "success" ? data.coverage.data : null;

  const summaryMetrics = [
    {
      label: "Total Coordinators",
      value: summary?.total,
      subtitle: "Registered coordinator accounts",
      icon: Users,
      variant: "iconCoordinators",
    },
    {
      label: "Active Coordinators",
      value: summary?.active,
      subtitle: summary ? `${summary.inactive} inactive accounts` : "Currently active accounts",
      icon: UserCheck,
      variant: "iconCompleted",
    },
    {
      label: "Approved Coordinators",
      value: summary?.approved,
      subtitle: "Approved coordinator profiles",
      icon: ShieldCheck,
      variant: "iconCompleted",
    },
    {
      label: "Available Coordinators",
      value: summary?.available,
      subtitle: "Active and marked available",
      icon: CalendarCheck,
      variant: "iconBookings",
    },
    {
      label: "Auto-assignment Candidates",
      value: summary?.autoAssignmentCandidates,
      subtitle: "Baseline eligibility conditions",
      icon: Zap,
      variant: "iconRevenue",
    },
    {
      label: "Average Coordinator Rating",
      value: summary?.averageRating ?? undefined,
      suffix: " / 5",
      subtitle: summary ? `${summary.totalRatings} total ratings` : "Weighted average rating",
      icon: Star,
      variant: "iconPending",
    },
  ];

  const performanceMetrics = [
    {
      label: "Accepted Requests",
      value: performance?.accepted,
      subtitle: "Accepted assignment events",
      icon: CheckCircle2,
      variant: "iconCompleted",
    },
    {
      label: "Rejected Requests",
      value: performance?.rejected,
      subtitle: "Rejected assignment events",
      icon: XCircle,
      variant: "iconCancelled",
    },
    {
      label: "Expired Requests",
      value: performance?.expired,
      subtitle: "Requests expired without acceptance",
      icon: Clock,
      variant: "iconPending",
    },
    {
      label: "Acceptance Rate",
      value: performance?.acceptanceRate ?? undefined,
      suffix: "%",
      subtitle: "Accepted / responded requests",
      icon: UserCheck,
      variant: "iconCompleted",
    },
    {
      label: "Completed Bookings",
      value: performance?.completedBookings,
      subtitle: "Completed coordinator bookings",
      icon: CalendarCheck,
      variant: "iconBookings",
    },
  ];

  const ratingColumns = [
    {
      key: "fullName",
      label: "Coordinator",
      render: (row) => <CoordinatorName row={row} />,
    },
    {
      key: "averageRating",
      label: "Rating",
      render: (row) => (
        <span className={styles.coordinatorRating}>
          <Star size={13} fill="currentColor" />

          {formatNumber(row.averageRating)}
          {" / 5"}
        </span>
      ),
    },
    {
      key: "totalRatings",
      label: "Reviews",
      render: (row) => formatNumber(row.totalRatings),
    },
  ];

  const workloadColumns = [
    {
      key: "fullName",
      label: "Coordinator",
      render: (row) => <CoordinatorName row={row} />,
    },
    {
      key: "assigned",
      label: "Assigned",
      render: (row) => formatNumber(row.assigned),
    },
    {
      key: "inProgress",
      label: "In Progress",
      render: (row) => formatNumber(row.inProgress),
    },
    {
      key: "total",
      label: "Total",
      render: (row) => formatNumber(row.total),
    },
  ];

  return (
    <section className={styles.coordinatorAnalyticsSection} aria-label="Coordinator analytics">
      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 className={styles.panelTitle}>Coordinator Analytics</h2>

          <p className={styles.panelSubtitle}>Workforce availability, coverage and performance</p>
        </div>

        <button
          type="button"
          className={styles.refreshBtn}
          onClick={() => navigate("/coordinators")}
        >
          Manage Coordinators
          <ArrowRight size={14} />
        </button>
      </div>

      {query.isError && (
        <p className={styles.panelMessage} role="alert">
          {hasData
            ? "Showing last available coordinator analytics."
            : "Coordinator analytics unavailable. Please refresh."}
        </p>
      )}

      <div className={styles.coordinatorMetrics}>
        {summaryMetrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} {...metricProps} />
        ))}
      </div>

      {hasData && (
        <>
          <div className={styles.distributionGrid}>
            <StatusDistribution
              title="Coordinator Approval"
              subtitle="All coordinator accounts"
              items={data.approvalStatuses}
              entityLabel="Coordinators"
              emptyMessage="No coordinator accounts."
            />

            <StatusDistribution
              title="Coordinator Availability"
              subtitle="Active coordinator accounts"
              items={data.availabilityStatuses}
              entityLabel="Coordinators"
              emptyMessage="No active coordinators."
            />

            <StatusDistribution
              title="Identity Verification"
              subtitle="Identity verification status"
              items={data.identityStatuses}
              entityLabel="Coordinators"
              emptyMessage="No coordinator accounts."
            />

            <StatusDistribution
              title="Bank Verification"
              subtitle="Bank document verification status"
              items={data.bankStatuses}
              entityLabel="Coordinators"
              emptyMessage="No coordinator accounts."
            />
          </div>

          <p className={styles.coordinatorFootnote}>
            Pending verification includes accounts that have not yet submitted documents.
          </p>

          {canReadBookings && (
            <>
              <div className={styles.panelTitleWrapper}>
                <h3 className={styles.panelTitle}>Assignment Performance</h3>

                <p className={styles.panelSubtitle}>All-time recorded assignment requests</p>
              </div>

              {performance ? (
                <>
                  <div className={styles.coordinatorMetrics}>
                    {performanceMetrics.map((metric) => (
                      <MetricCard key={metric.label} {...metric} {...metricProps} />
                    ))}
                  </div>

                  <StatusDistribution
                    title="Assignment Request Status"
                    subtitle="Historical request events"
                    items={performance.requestStatuses}
                    entityLabel="Requests"
                    emptyMessage="No assignment requests."
                  />

                  <CoordinatorTable
                    title="Current Coordinator Workload"
                    subtitle="Top 10 by outstanding accepted bookings"
                    columns={workloadColumns}
                    rows={performance.workload}
                    emptyMessage="No outstanding coordinator bookings."
                  />
                </>
              ) : (
                <p className={styles.panelMessage} role="status">
                  Assignment performance unavailable.
                </p>
              )}
            </>
          )}

          <div className={styles.coordinatorDetailsGrid}>
            <CoordinatorTable
              title="Top Rated Coordinators"
              subtitle="Active approved coordinators with ratings"
              columns={ratingColumns}
              rows={data.topRated}
              emptyMessage="No rated coordinators."
            />

            {canReadLocations && coverage && <LocationCoverage data={coverage} />}

            {canReadLocations && !coverage && (
              <section className={styles.mainPanel}>
                <h3 className={styles.panelTitle}>Serviceable Location Coverage</h3>

                <p className={styles.panelMessage}>Location coverage unavailable.</p>
              </section>
            )}
          </div>

          <p className={styles.coordinatorFootnote}>
            Auto-assignment candidates satisfy baseline account conditions only. Booking-specific
            eligibility depends on location, schedule, preferences and coordinator capacity.
          </p>
        </>
      )}
    </section>
  );
}
