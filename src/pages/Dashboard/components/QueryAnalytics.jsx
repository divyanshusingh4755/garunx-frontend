import { MessageSquare, ArrowRight } from "lucide-react";

import { useNavigate } from "react-router-dom";

import EngagementPanel from "./EngagementPanel";

import EngagementMetricGrid from "./EngagementMetricGrid";

import StatusDistribution from "./StatusDistribution";

import RankingChart from "./RankingChart";

import ActivityPanel from "./ActivityPanel";

import { formatActivityStatus, formatActivityDate, getActivityStatusTone } from "../activityUtils";

import styles from "../dashboard.module.css";

const STATUS_CLASSES = {
  success: styles.activityStatusSuccess,
  warning: styles.activityStatusWarning,
  danger: styles.activityStatusDanger,
  info: styles.activityStatusInfo,
  neutral: styles.activityStatusNeutral,
};

function QueryItem({ item }) {
  const tone = getActivityStatusTone(item.status);

  return (
    <>
      <div className={styles.activityItemIcon}>
        <MessageSquare size={18} />
      </div>

      <div className={styles.activityItemContent}>
        <strong className={styles.activityItemTitle}>{item.queryReference}</strong>

        <span className={styles.activityItemSubtitle}>{item.subject}</span>

        <span className={styles.activityItemDescription}>
          {formatActivityStatus(item.category)}

          {" · "}

          {formatActivityStatus(item.priority)}

          {" priority"}
        </span>

        <span className={styles.activityItemDate}>{formatActivityDate(item.createdAt)}</span>
      </div>

      <div className={styles.activityItemRight}>
        <span className={`${styles.activityStatus} ` + STATUS_CLASSES[tone]}>
          {formatActivityStatus(item.status)}
        </span>

        {item.adminUnreadCount > 0 && (
          <span className={styles.queryUnreadCount}>{item.adminUnreadCount} unread</span>
        )}
      </div>
    </>
  );
}

export default function QueryAnalytics({ section, isLoading }) {
  const navigate = useNavigate();

  return (
    <EngagementPanel
      title="Customer Support Analytics"
      subtitle={"Support workload, priorities " + "and resolution performance"}
      icon={MessageSquare}
      section={section}
      isLoading={isLoading}
    >
      {(data) => {
        const summary = data.summary;

        return (
          <>
            <EngagementMetricGrid
              metrics={[
                {
                  label: "Total Queries",

                  value: summary.totalQueries,
                },

                {
                  label: "Open Queries",

                  value: summary.openQueries,
                },

                {
                  label: "Pending",

                  value: summary.pendingQueries,
                },

                {
                  label: "Ongoing",

                  value: summary.ongoingQueries,
                },

                {
                  label: "Resolved",

                  value: summary.resolvedQueries,
                },

                {
                  label: "Rejected",

                  value: summary.rejectedQueries,
                },

                {
                  label: "Resolution Rate",

                  value: summary.resolutionRate,

                  suffix: "%",
                },

                {
                  label: "Average Resolution",

                  value: summary.averageResolutionHours,

                  suffix: " hrs",

                  description: `${summary.resolutionSampleSize} ` + "resolved queries",
                },

                {
                  label: "High / Urgent Open",

                  value: summary.highPriorityOpen,
                },

                {
                  label: "Unassigned Open",

                  value: summary.unassignedOpen,
                },

                {
                  label: "Unread Open",

                  value: summary.unreadOpen,
                },

                {
                  label: "Open Over 24 Hours",

                  value: summary.openOver24Hours,

                  description: "Ageing indicator, not SLA breach",
                },
              ]}
            />

            <div className={styles.engagementCharts}>
              <StatusDistribution
                title="Query Status"
                subtitle={"All non-deleted queries"}
                items={data.statuses}
              />

              <StatusDistribution
                title="Open Query Priorities"
                subtitle={"Pending and ongoing queries"}
                items={data.openPriorities}
              />

              <RankingChart
                title="Query Categories"
                subtitle={"Queries by support category"}
                section={{
                  status: "success",

                  data: data.categories.map((item) => ({
                    ...item,

                    name: formatActivityStatus(item.name),
                  })),
                }}
                color="#0284c7"
                unit="queries"
              />

              <StatusDistribution
                title="Requester Type"
                subtitle={"Customers and coordinators"}
                items={data.requesterTypes}
              />
            </div>

            <ActivityPanel
              title="Recent Active Queries"
              subtitle={`${summary.openQueries} ` + "pending and ongoing queries"}
              icon={MessageSquare}
              section={{
                status: "success",
                data: data.recentActive,
              }}
              viewAllPath="/queries"
              renderItem={(item) => <QueryItem item={item} />}
            />

            <button
              type="button"
              className={styles.engagementAction}
              onClick={() => navigate("/queries")}
            >
              Manage Customer Queries
              <ArrowRight size={16} />
            </button>
          </>
        );
      }}
    </EngagementPanel>
  );
}
