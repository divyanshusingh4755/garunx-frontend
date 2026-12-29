import React, { useState } from "react";
import {
  Users,
  UserCheck,
  Star,
  IndianRupee,
  RefreshCw,
  Calendar,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { fetchUsers } from "../../services/userServices";
import { fetchAllReviews } from "../../services/reviewServices";
import axiosInstance from "../../api/axiosInstance";
import BOOKING_ENDPOINTS from "../../api/endpoints/booking";
import { fetchAllQueries } from "../../services/queryServices";
import { requireCount, readBookingStats, loadActiveQueries, bookingBuckets, loadBookingTrends, formatMetric } from "./dashboardData";
import styles from "./dashboard.module.css";
import { usePermission } from "../../hooks/usePermission";

const queryOptions = { staleTime: 30000, retry: false };
const MetricBadge = ({ query }) => (
  <span className={query.isError || query.isPending ? styles.badgeUnavailable : styles.badgeSuccess}>
    {query.isError ? (query.data === undefined ? "Unavailable" : "Stale") : query.isPending ? "Loading" : "Live"}
  </span>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { isReady, canAccess } = usePermission();

  const canReadUsers =
    isReady && canAccess("user.read");

  const canReadCoordinators =
    isReady && canAccess("coordinator.read");

  const canReadReviews =
    isReady && canAccess("review.read_all");

  const canReadBookings =
    isReady && canAccess("booking.read");

  const canReadQueries =
    isReady && canAccess("user_query.read");
  const [timeRange, setTimeRange] = useState("7_days");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const usersQuery = useQuery({
    ...queryOptions,

    enabled: canReadUsers,

    queryKey: ["dashboard-users-count"],

    queryFn: async () => {
      const response = await fetchUsers({
        page: 1,
        limit: 1,
        role: "USER",
      });

      return requireCount(
        response,
        response.pagination?.total
      );
    },
  });

  const coordinatorsQuery = useQuery({
    ...queryOptions,

    enabled: canReadCoordinators,

    queryKey: ["dashboard-coordinators-count"],

    queryFn: async () => {
      const response = await fetchUsers({
        page: 1,
        limit: 1,
        role: "COORDINATOR",
        isComplete: true,
      });

      return requireCount(
        response,
        response.pagination?.total
      );
    },
  });

  const reviewsQuery = useQuery({
    ...queryOptions,

    enabled: canReadReviews,

    queryKey: ["dashboard-reviews-count"],

    queryFn: async () => {
      const response = await fetchAllReviews({
        page: 1,
        limit: 1,
        isDeleted: false,
      });

      return requireCount(
        response,
        response.total
      );
    },
  });

  const statsQuery = useQuery({
    ...queryOptions,

    enabled: canReadBookings,

    queryKey: ["dashboard-booking-stats"],

    queryFn: async () =>
      readBookingStats(
        (
          await axiosInstance.get(
            `${BOOKING_ENDPOINTS.GET_ALL_BOOKINGS}/stats`
          )
        ).data
      ),
  });

  const queriesQuery = useQuery({
    ...queryOptions,

    enabled: canReadQueries,

    queryKey: ["dashboard-active-queries"],

    queryFn: () =>
      loadActiveQueries(fetchAllQueries),
  });

  const buckets = bookingBuckets(timeRange);

  const trendsQuery = useQuery({
    ...queryOptions,

    enabled: canReadBookings,

    queryKey: [
      "dashboard-booking-trends",
      timeRange,
      buckets,
    ],

    queryFn: () =>
      loadBookingTrends(
        buckets,
        async (params) =>
          (
            await axiosInstance.get(
              BOOKING_ENDPOINTS.GET_ALL_BOOKINGS,
              { params }
            )
          ).data
      ),
  });

  const totalUsersCount = formatMetric(usersQuery, value => value);
  const totalCoordinatorsCount = formatMetric(coordinatorsQuery, value => value);
  const totalReviewsCount = formatMetric(reviewsQuery, value => value);
  const totalRevenueFormatted = formatMetric(statsQuery, value => value.totalRevenue, true);
  const totalBookingsCount = formatMetric(statsQuery, value => value.totalBookings);
  const activeQueriesCount = formatMetric(queriesQuery, value => value.total);
  const activeQueriesList = queriesQuery.data?.items ?? [];
  const chartData = trendsQuery.data ?? [];
  // Refresh the visible range only and wait for all requests to settle.
  const handleRefresh = async () => {
    if (isRefreshing || !isReady) {
      return;
    }

    const authorizedQueries = [
      canReadUsers ? usersQuery : null,

      canReadCoordinators
        ? coordinatorsQuery
        : null,

      canReadReviews ? reviewsQuery : null,

      canReadBookings ? statsQuery : null,

      canReadQueries ? queriesQuery : null,

      canReadBookings ? trendsQuery : null,
    ].filter(Boolean);

    if (authorizedQueries.length === 0) {
      return;
    }

    setIsRefreshing(true);

    try {
      const results = await Promise.allSettled(
        authorizedQueries.map((query) =>
          query.refetch({
            throwOnError: true,
          })
        )
      );

      if (
        results.some(
          (result) =>
            result.status === "rejected"
        )
      ) {
        toast.error(
          "Some dashboard metrics could not be refreshed. Please try again."
        );
      } else {
        toast.success(
          "Dashboard metrics refreshed."
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Top Banner */}
      <div className={styles.headerBanner}>
        <div>
          <span className={styles.greeting}>Hi GarunX,</span>
          <h1 className={styles.pageTitle}>Dashboard Overview</h1>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.refreshBtn}
            onClick={handleRefresh}
            title="Refresh metrics from server"
            disabled={isRefreshing}
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? styles.spinning : ""}
            />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* 4 Metric Cards (Real Live Data) */}
      {(
        canReadUsers ||
        canReadCoordinators ||
        canReadReviews ||
        canReadBookings
      ) && (
          <div className={styles.statsGrid}>
            {/* 1. Total Users */}
            {canReadUsers && (
              <div className={styles.statCard}>
                <div className={styles.statCardHeader}>
                  <span className={styles.statLabel}>Total Users</span>
                  <div className={`${styles.iconWrapper} ${styles.iconUsers}`}>
                    <Users size={20} strokeWidth={2.2} />
                  </div>
                </div>
                <div className={styles.statCardBody}>
                  <span className={styles.statValue}>{totalUsersCount}</span>
                  <MetricBadge query={usersQuery} />
                </div>
                <p className={styles.statSubtitle}>Registered platform users</p>
              </div>
            )}

            {/* 2. Total Coordinators */}
            {canReadCoordinators && (
              <div className={styles.statCard}>
                <div className={styles.statCardHeader}>
                  <span className={styles.statLabel}>Total Coordinators</span>
                  <div className={`${styles.iconWrapper} ${styles.iconCoordinators}`}>
                    <UserCheck size={20} strokeWidth={2.2} />
                  </div>
                </div>
                <div className={styles.statCardBody}>
                  <span className={styles.statValue}>{totalCoordinatorsCount}</span>
                  <MetricBadge query={coordinatorsQuery} />
                </div>
                <p className={styles.statSubtitle}>Completed coordinator profiles</p>
              </div>
            )}

            {/* 3. Total Review */}
            {canReadReviews && (
              <div className={styles.statCard}>
                <div className={styles.statCardHeader}>
                  <span className={styles.statLabel}>Total Reviews</span>
                  <div className={`${styles.iconWrapper} ${styles.iconReview}`}>
                    <Star size={20} strokeWidth={2.2} />
                  </div>
                </div>
                <div className={styles.statCardBody}>
                  <span className={styles.statValue}>{totalReviewsCount}</span>
                  <MetricBadge query={reviewsQuery} />
                </div>
                <p className={styles.statSubtitle}>Customer & coordinator feedback</p>
              </div>
            )}

            {/* 4. Total Revenue */}
            {canReadBookings && (
              <div className={styles.statCard}>
                <div className={styles.statCardHeader}>
                  <span className={styles.statLabel}>Total Revenue</span>
                  <div className={`${styles.iconWrapper} ${styles.iconRevenue}`}>
                    <IndianRupee size={20} strokeWidth={2.2} />
                  </div>
                </div>
                <div className={styles.statCardBody}>
                  <span className={styles.statValue}>{totalRevenueFormatted}</span>
                  <MetricBadge query={statsQuery} />
                </div>
                <p className={styles.statSubtitle}>Fully paid booking value</p>
              </div>
            )}
          </div>
        )}


      {/* Lower Section: Booking Trends + Real Active Queries */}
      {(canReadBookings || canReadQueries) && (
        <div className={styles.lowerGrid}>
          {/* Left: Real Booking Volume & Comparison */}
          {canReadBookings && (
            <div className={styles.mainPanel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrapper}>
                  <h3 className={styles.panelTitle}>Booking Volume & Trends</h3>
                  <p className={styles.panelSubtitle}>
                    Bookings created in the selected period
                  </p>
                </div>

                <div className={styles.filterGroup}>
                  {/* Total Booking indicator right before filter */}
                  <div className={styles.totalBookingsBadge}>
                    <Calendar size={14} />
                    <span>
                      Total Bookings: <strong>{totalBookingsCount}</strong>{statsQuery.isError && statsQuery.data ? " (stale)" : ""}
                    </span>
                  </div>

                  {/* 7 Days & Monthly Comparison Dropdown */}
                  <select
                    className={styles.dateSelect}
                    value={timeRange}
                    aria-label="Booking trend period"
                    onChange={(e) => setTimeRange(e.target.value)}
                  >
                    <option value="7_days">Last 7 Days</option>
                    <option value="monthly_comp">Monthly Comparison</option>
                    <option value="this_month">This Month (Weeks)</option>
                  </select>
                </div>
              </div>

              <div className={styles.chartContainer}>
                {trendsQuery.isPending && !trendsQuery.isError ? (
                  <p className={styles.panelMessage} role="status">Loading booking trends...</p>
                ) : trendsQuery.isError && !trendsQuery.data ? (
                  <p className={styles.panelMessage} role="alert">Booking trends unavailable. Please refresh.</p>
                ) : (
                  <>
                    {trendsQuery.isError && <p className={styles.panelMessage}>Showing last available booking trends.</p>}
                    {chartData.length > 0 && chartData.every(item => item.count === 0) && (
                      <p className={styles.panelMessage}>No bookings in this period.</p>
                    )}
                    <div className={styles.chartBarsWrapper}>
                      {chartData.map((item, idx) => (
                        <div key={idx} className={styles.barCol} tabIndex={0} aria-label={`${item.label}: ${item.value}`}>
                          <div className={styles.barTooltip}>{item.value}</div>
                          <div className={styles.barTrack}>
                            <div
                              className={styles.barFill}
                              style={{
                                height: `${item.height}%`,
                                backgroundColor: item.color,
                              }}
                            />
                          </div>
                          <span className={styles.barLabel}>{item.label}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Right: Active Queries Panel */}
          {canReadQueries && (
            <div className={styles.sidePanel}>
              <div>
                <div className={styles.panelHeader}>
                  <div className={styles.panelTitleWrapper}>
                    <h3 className={styles.panelTitle}>Active Queries</h3>
                    <p className={styles.panelSubtitle}>
                      Customer & coordinator tickets
                    </p>
                  </div>
                  <span className={styles.queryHeaderBadge}>
                    <span className={styles.pulsingAmberDot}></span>
                    {queriesQuery.isError && !queriesQuery.data ? "Unavailable" : `${activeQueriesCount} Active`}
                  </span>
                </div>

                {queriesQuery.isError && queriesQuery.data && <p className={styles.panelMessage}>Showing last available queries.</p>}
                <div className={styles.queryList}>
                  {queriesQuery.isError && !queriesQuery.data ? (
                    <p className={styles.panelMessage} role="alert">Active queries unavailable. Please refresh.</p>
                  ) : queriesQuery.isPending ? (
                    <p className={styles.panelMessage} role="status">Loading active queries...</p>
                  ) : activeQueriesList.length > 0 ? (
                    activeQueriesList.map((query, idx) => (
                      <button
                        type="button"
                        key={query._id || idx}
                        className={styles.queryCard}
                        onClick={() => navigate("/queries")}
                        title="Click to view in Manage Queries"
                      >
                        <span className={styles.queryTop}>
                          <span className={styles.queryRef}>
                            {query.queryReference || "—"}
                          </span>
                          <span className={styles.queryStatusPill}>
                            <span className={styles.pulsingAmberDot}></span>
                            {query.status}
                          </span>
                        </span>

                        <span className={styles.querySubject}>
                          {query.subject || "No subject"}
                        </span>

                        <span className={styles.queryMeta}>
                          <span className={styles.queryRequester}>
                            {query.requesterId?.fullName || "Unknown requester"} •{" "}
                            {query.requesterId?.role || query.requesterType || "—"}
                          </span>
                          <span>
                            {query.createdAt
                              ? new Date(query.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                              })
                              : "—"}
                          </span>
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className={styles.emptyQueryBox}>
                      <CheckCircle2 size={32} color="#10b981" />
                      <p className={styles.emptyQueryText}>No active queries</p>
                      <span className={styles.emptyQuerySub}>
                        No pending or ongoing tickets.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                className={styles.viewAllBtn}
                onClick={() => navigate("/queries")}
              >
                <span>View All Queries</span>
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
