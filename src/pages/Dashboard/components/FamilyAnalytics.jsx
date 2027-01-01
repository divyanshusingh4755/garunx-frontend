import {
  Network,
  Users,
  UserCheck,
  HeartPulse,
  BookOpen,
  Share2,
  FileSearch,
  Clock,
  CheckCircle2,
  XCircle,
  IndianRupee,
  Wallet,
  RotateCcw,
  CalendarClock,
  Percent,
} from "lucide-react";

import { usePermission } from "../../../hooks/usePermission";

import MetricCard from "./MetricCard";

import StatusDistribution from "./StatusDistribution";

import FamilyGrowthChart from "./FamilyGrowthChart";

import styles from "../dashboard.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN");

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? numberFormatter.format(value) : "—";
}

function formatCurrency(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? currencyFormatter.format(value)
    : "—";
}

function SectionMessage({ loading, section }) {
  if (loading) {
    return (
      <p className={styles.panelMessage} role="status">
        Loading analytics...
      </p>
    );
  }

  return (
    <p className={styles.panelMessage} role="alert">
      {section?.status === "forbidden"
        ? "Analytics access unavailable."
        : "Analytics unavailable. Please refresh."}
    </p>
  );
}

function AccessRequestsTable({ data }) {
  const rows = [
    {
      label: "Pending",
      key: "pending",
    },
    {
      label: "Approved",
      key: "approved",
    },
    {
      label: "Rejected",
      key: "rejected",
    },
    {
      label: "Expired",
      key: "expired",
    },
  ];

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>Invitations & Access Requests</h3>

          <p className={styles.panelSubtitle}>Recorded invitation and join requests</p>
        </div>
      </div>

      <div className={styles.coordinatorTableScroll}>
        <table data-admin-table className={styles.coordinatorTable}>
          <thead>
            <tr>
              <th scope="col">Status</th>

              <th scope="col">Invitations</th>

              <th scope="col">Join Requests</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>

                <td>{formatNumber(data.invitations?.[row.key])}</td>

                <td>{formatNumber(data.joinRequests?.[row.key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={styles.coordinatorFootnote}>
        Expired invitations are excluded from pending invitation counts.
      </p>
    </section>
  );
}

function MetricGrid({ metrics, metricProps }) {
  return (
    <div className={styles.familyMetrics}>
      {metrics.map((metric) => (
        <MetricCard key={metric.label} {...metric} {...metricProps} />
      ))}
    </div>
  );
}

function ResearchFinance({ data }) {
  const metrics = [
    {
      label: "Gross Collected",
      value: data.grossCollected,
      icon: IndianRupee,
    },
    {
      label: "Successful Refunds",
      value: data.successfulRefunds,
      icon: RotateCcw,
    },
    {
      label: "Net Collections",
      value: data.netCollections,
      icon: Wallet,
    },
    {
      label: "Pending Refunds",
      value: data.pendingRefunds,
      icon: Clock,
    },
    {
      label: "Awaiting Payment",
      value: data.awaitingPayment,
      icon: CalendarClock,
    },
  ];

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>Research Financial Summary</h3>

          <p className={styles.panelSubtitle}>All-time recorded research collections</p>
        </div>
      </div>

      <div className={styles.familyFinanceGrid}>
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div key={metric.label} className={styles.familyFinanceCard}>
              <Icon size={18} />

              <span>{metric.label}</span>

              <strong>{formatCurrency(metric.value)}</strong>
            </div>
          );
        })}
      </div>

      <p className={styles.coordinatorFootnote}>
        Net collections exclude successful refunds but do not represent profit. Pending refunds are
        reported separately.
      </p>
    </section>
  );
}

export default function FamilyAnalytics({ query }) {
  const { isReady, canAccess } = usePermission();

  const canReadTrees = isReady && canAccess("family_tree.read_any");

  const canReadResearch = isReady && canAccess("family_research.read");

  const canReadResearchFinance =
    canReadResearch && canAccess("finance.overview_read") && canAccess("finance.refund_read");

  if (!canReadTrees && !canReadResearch) {
    return null;
  }

  const data = query.data;

  const isLoading = query.isPending && !query.isError;

  const metricProps = {
    isLoading: false,
    isError: query.isError,
    isStale: query.isError && Boolean(data),
  };

  const trees = canReadTrees && data?.trees?.status === "success" ? data.trees.data : null;

  const accessRequests =
    canReadTrees && data?.accessRequests?.status === "success" ? data.accessRequests.data : null;

  const research =
    canReadResearch && data?.research?.status === "success" ? data.research.data : null;

  const researchFinance =
    canReadResearchFinance && data?.researchFinance?.status === "success"
      ? data.researchFinance.data
      : null;

  const treeSummary = trees?.summary;

  const researchSummary = research?.summary;

  const treeMetrics = [
    {
      label: "Total Family Trees",
      value: treeSummary?.totalTrees,
      subtitle: "Unique family owner groups",
      icon: Network,
      variant: "iconBookings",
    },
    {
      label: "Total Family Members",
      value: treeSummary?.totalMembers,
      subtitle: "Non-deleted member records",
      icon: Users,
      variant: "iconCoordinators",
    },
    {
      label: "Living Members",
      value: treeSummary?.livingMembers,
      subtitle: "Members recorded as alive",
      icon: HeartPulse,
      variant: "iconCompleted",
    },
    {
      label: "Deceased Members",
      value: treeSummary?.deceasedMembers,
      subtitle: "Members recorded as deceased",
      icon: BookOpen,
      variant: "iconBookings",
    },
    {
      label: "Linked Users",
      value: treeSummary?.linkedUsers,
      subtitle: "Distinct linked account IDs",
      icon: UserCheck,
      variant: "iconCompleted",
    },
    {
      label: "Shared Family Trees",
      value: treeSummary?.sharedTrees,
      subtitle: "Trees with non-owner linked users",
      icon: Share2,
      variant: "iconCoordinators",
    },
    {
      label: "Average Members per Tree",
      value: treeSummary?.averageMembersPerTree ?? undefined,
      subtitle: "Members divided by owner groups",
      icon: Users,
      variant: "iconBookings",
    },
  ];

  const researchMetrics = [
    {
      label: "Total Research Requests",
      value: researchSummary?.total,
      subtitle: "All recorded requests",
      icon: FileSearch,
      variant: "iconBookings",
    },
    {
      label: "Awaiting Payment",
      value: researchSummary?.pendingPayment,
      subtitle: "Requests pending payment",
      icon: IndianRupee,
      variant: "iconPending",
    },
    {
      label: "Research In Progress",
      value: researchSummary?.inProgress,
      subtitle: "Ongoing research requests",
      icon: Clock,
      variant: "iconPending",
    },
    {
      label: "Completed Research",
      value: researchSummary?.completed,
      subtitle: "Successfully completed requests",
      icon: CheckCircle2,
      variant: "iconCompleted",
    },
    {
      label: "Cancelled Research",
      value: researchSummary?.cancelled,
      subtitle: "Cancelled requests",
      icon: XCircle,
      variant: "iconCancelled",
    },
    {
      label: "Completion Rate",
      value: researchSummary?.completionRate ?? undefined,
      suffix: "%",
      subtitle: "Completed / all requests",
      icon: Percent,
      variant: "iconCompleted",
    },
    {
      label: "Average Completion Time",
      value: researchSummary?.averageCompletionDays ?? undefined,
      suffix: " days",
      subtitle: researchSummary
        ? `${researchSummary.completionSampleCount} valid completed records`
        : "Time from payment to completion",
      icon: CalendarClock,
      variant: "iconBookings",
    },
  ];

  return (
    <section
      className={styles.familyAnalyticsSection}
      aria-label="Family tree and research analytics"
    >
      {query.isError && data && (
        <p className={styles.panelMessage} role="status">
          Showing last available family analytics. Refresh to try again.
        </p>
      )}

      {canReadTrees && (
        <>
          <div className={styles.analyticsHeader}>
            <div className={styles.panelTitleWrapper}>
              <h2 className={styles.panelTitle}>Family Tree Analytics</h2>

              <p className={styles.panelSubtitle}>Family records, linked users and shared access</p>
            </div>
          </div>

          {trees ? (
            <>
              <MetricGrid metrics={treeMetrics} metricProps={metricProps} />

              <div className={styles.familyDetailsGrid}>
                <StatusDistribution
                  title="Family Member Life Status"
                  subtitle="Non-deleted members"
                  items={trees.lifeStatuses}
                  entityLabel="Members"
                  emptyMessage="No family members."
                />

                <FamilyGrowthChart
                  title="Family Member Growth"
                  subtitle="New surviving member records"
                  items={trees.memberGrowth}
                />

                <FamilyGrowthChart
                  title="Family Tree Growth"
                  subtitle="Based on earliest surviving member"
                  items={trees.treeGrowth}
                  color="#0d9488"
                />

                {accessRequests ? (
                  <AccessRequestsTable data={accessRequests} />
                ) : (
                  <section className={styles.mainPanel}>
                    <h3 className={styles.panelTitle}>Invitations & Access Requests</h3>

                    <SectionMessage loading={isLoading} section={data?.accessRequests} />
                  </section>
                )}
              </div>

              <p className={styles.coordinatorFootnote}>
                Growth statistics exclude deleted members. Tree creation dates are estimated using
                the earliest surviving member record.
              </p>
            </>
          ) : (
            <>
              <SectionMessage loading={isLoading} section={data?.trees} />

              {accessRequests && <AccessRequestsTable data={accessRequests} />}
            </>
          )}
        </>
      )}

      {canReadResearch && (
        <>
          <div className={styles.analyticsHeader}>
            <div className={styles.panelTitleWrapper}>
              <h2 className={styles.panelTitle}>Family Research Analytics</h2>

              <p className={styles.panelSubtitle}>Research lifecycle and completion performance</p>
            </div>
          </div>

          {research ? (
            <>
              <MetricGrid metrics={researchMetrics} metricProps={metricProps} />

              <div className={styles.familyDetailsGrid}>
                <StatusDistribution
                  title="Research Request Status"
                  subtitle="All recorded research requests"
                  items={research.statuses}
                  entityLabel="Requests"
                  emptyMessage="No research requests."
                />

                <FamilyGrowthChart
                  title="Research Request Growth"
                  subtitle="New research requests by month"
                  items={research.growth}
                  color="#7c3aed"
                />
              </div>
            </>
          ) : (
            <SectionMessage loading={isLoading} section={data?.research} />
          )}
        </>
      )}

      {canReadResearchFinance &&
        (researchFinance ? (
          <ResearchFinance data={researchFinance} />
        ) : (
          <section className={styles.mainPanel}>
            <h3 className={styles.panelTitle}>Research Financial Summary</h3>

            <SectionMessage loading={isLoading} section={data?.researchFinance} />
          </section>
        ))}
    </section>
  );
}
