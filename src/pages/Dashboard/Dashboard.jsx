import React, { useState, useMemo } from "react";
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { fetchUsers } from "../../services/userServices";
import { fetchAllReviews } from "../../services/reviewServices";
import { fetchBookings } from "../../services/bookingServices";
import { fetchAllQueries } from "../../services/queryServices";
import Loader from "../../components/UI/Loader/Loader";
import styles from "./dashboard.module.css";

// Helper to extract total count from any GarunX backend response structure
const extractCount = (res) => {
  if (!res) return 0;
  if (typeof res.pagination?.totalResults === "number") return res.pagination.totalResults;
  if (typeof res.pagination?.total === "number") return res.pagination.total;
  if (typeof res.pagination?.totalCount === "number") return res.pagination.totalCount;
  if (typeof res.total === "number") return res.total;
  if (typeof res.totalUsers === "number") return res.totalUsers;
  if (typeof res.totalCoordinators === "number") return res.totalCoordinators;
  if (typeof res.totalBookings === "number") return res.totalBookings;
  if (typeof res.totalItems === "number") return res.totalItems;
  if (typeof res.count === "number") return res.count;
  if (Array.isArray(res.data)) return res.data.length;
  if (Array.isArray(res.users)) return res.users.length;
  if (Array.isArray(res.bookings)) return res.bookings.length;
  if (Array.isArray(res)) return res.length;
  return 0;
};

const Dashboard = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [timeRange, setTimeRange] = useState("7_days");
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 1. Fetch Real Users
  const { data: usersData, isLoading: isUsersLoading } = useQuery({
    queryKey: ["dashboard-users-count"],
    queryFn: () =>
      fetchUsers({
        page: 1,
        limit: 10,
        role: "USER",
        isComplete: true,
      }),
    staleTime: 30000,
  });

  // 2. Fetch Real Coordinators
  const { data: coordinatorsData, isLoading: isCoordinatorsLoading } = useQuery({
    queryKey: ["dashboard-coordinators-count"],
    queryFn: () =>
      fetchUsers({
        page: 1,
        limit: 10,
        role: "COORDINATOR",
        isComplete: true,
      }),
    staleTime: 30000,
  });

  // 3. Fetch Real Reviews
  const { data: reviewsData, isLoading: isReviewsLoading } = useQuery({
    queryKey: ["dashboard-reviews-count"],
    queryFn: () => fetchAllReviews({}),
    staleTime: 30000,
  });

  // 4. Fetch Real Bookings & Revenue
  const { data: bookingsData, isLoading: isBookingsLoading } = useQuery({
    queryKey: ["dashboard-bookings-count"],
    queryFn: () => fetchBookings({ page: 1, limit: 100 }),
    staleTime: 30000,
  });

  // 5. Fetch Real Queries
  const { data: queriesData, isLoading: isQueriesLoading } = useQuery({
    queryKey: ["dashboard-queries-count"],
    queryFn: () => fetchAllQueries({}),
    staleTime: 30000,
  });

  // Metric 1: Total Real Users
  const totalUsersCount = useMemo(() => {
    if (isUsersLoading) return "...";
    return extractCount(usersData).toLocaleString("en-IN");
  }, [usersData, isUsersLoading]);

  // Metric 2: Total Real Coordinators
  const totalCoordinatorsCount = useMemo(() => {
    if (isCoordinatorsLoading) return "...";
    return extractCount(coordinatorsData).toLocaleString("en-IN");
  }, [coordinatorsData, isCoordinatorsLoading]);

  // Metric 3: Total Real Reviews
  const totalReviewsCount = useMemo(() => {
    if (isReviewsLoading) return "...";
    const list = Array.isArray(reviewsData)
      ? reviewsData
      : Array.isArray(reviewsData?.data)
      ? reviewsData.data
      : Array.isArray(reviewsData?.reviews)
      ? reviewsData.reviews
      : [];
    const count = reviewsData?.total ?? reviewsData?.count ?? list.length;
    return Number(count || 0).toLocaleString("en-IN");
  }, [reviewsData, isReviewsLoading]);

  // Metric 4: Total Real Revenue (Calculated from bookings)
  const totalRevenueFormatted = useMemo(() => {
    if (isBookingsLoading) return "...";
    const bookingsList = Array.isArray(bookingsData?.data)
      ? bookingsData.data
      : Array.isArray(bookingsData?.bookings)
      ? bookingsData.bookings
      : Array.isArray(bookingsData)
      ? bookingsData
      : [];

    const sum = bookingsList.reduce((acc, curr) => {
      const val =
        curr?.payment?.amountPaid ??
        curr?.pricing?.grandTotal ??
        curr?.pricing?.total ??
        curr?.totalAmount ??
        curr?.amount ??
        0;
      return acc + Number(val || 0);
    }, 0);

    if (sum >= 100000) {
      return `₹${(sum / 1000).toFixed(1)}K`;
    }
    return `₹${sum.toLocaleString("en-IN")}`;
  }, [bookingsData, isBookingsLoading]);

  // Total Real Bookings Count for chart filter section
  const totalBookingsCount = useMemo(() => {
    if (isBookingsLoading) return "...";
    const apiCount =
      bookingsData?.totalItems ??
      bookingsData?.totalBookings ??
      bookingsData?.pagination?.totalResults ??
      bookingsData?.pagination?.total ??
      (Array.isArray(bookingsData?.data)
        ? bookingsData.data.length
        : Array.isArray(bookingsData?.bookings)
        ? bookingsData.bookings.length
        : Array.isArray(bookingsData)
        ? bookingsData.length
        : 0);

    return Number(apiCount || 0).toLocaleString("en-IN");
  }, [bookingsData, isBookingsLoading]);

  // Real Active Queries List & Count
  const { activeQueriesList, activeQueriesCount } = useMemo(() => {
    const rawList = Array.isArray(queriesData)
      ? queriesData
      : Array.isArray(queriesData?.data)
      ? queriesData.data
      : Array.isArray(queriesData?.queries)
      ? queriesData.queries
      : [];

    const ongoing = rawList.filter(
      (q) => q.status === "ONGOING" || q.status === "OPEN" || q.status === "PENDING"
    );

    return {
      activeQueriesList: (ongoing.length > 0 ? ongoing : rawList).slice(0, 3),
      activeQueriesCount: ongoing.length || rawList.length,
    };
  }, [queriesData]);

  // Refresh all dashboard metrics
  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dashboard-users-count"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-coordinators-count"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-reviews-count"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-bookings-count"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard-queries-count"] }),
    ]);
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("All metrics synced with server!");
    }, 600);
  };

  // Real Dynamic Chart Data calculated from Bookings
  const chartData = useMemo(() => {
    const bookingsList = Array.isArray(bookingsData?.data)
      ? bookingsData.data
      : Array.isArray(bookingsData?.bookings)
      ? bookingsData.bookings
      : Array.isArray(bookingsData)
      ? bookingsData
      : [];

    const colors = ["#2563EB", "#E0E7FF", "#C7D2FE", "#3B82F6", "#BFDBFE", "#1D4ED8", "#60A5FA"];

    if (timeRange === "monthly_comp") {
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const last7Months = [];
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        last7Months.push({ mIdx: d.getMonth(), year: d.getFullYear(), label: monthNames[d.getMonth()] });
      }

      const counts = last7Months.map(({ mIdx, year, label }, idx) => {
        const count = bookingsList.filter((b) => {
          const raw = b?.createdAt || b?.scheduledAt;
          if (!raw) return false;
          const bd = new Date(raw);
          return bd.getMonth() === mIdx && bd.getFullYear() === year;
        }).length;

        return { label, count, color: colors[idx % colors.length] };
      });

      const maxCount = Math.max(...counts.map((c) => c.count), 1);
      return counts.map((c) => ({
        label: c.label,
        height: Math.max(Math.round((c.count / maxCount) * 100), c.count > 0 ? 15 : 6),
        color: c.color,
        value: `${c.count} bookings`,
      }));
    }

    if (timeRange === "this_month") {
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      const weeks = [
        { label: "W1", minDay: 1, maxDay: 7 },
        { label: "W2", minDay: 8, maxDay: 14 },
        { label: "W3", minDay: 15, maxDay: 21 },
        { label: "W4", minDay: 22, maxDay: 31 },
      ];

      const counts = weeks.map((w, idx) => {
        const count = bookingsList.filter((b) => {
          const raw = b?.createdAt || b?.scheduledAt;
          if (!raw) return false;
          const bd = new Date(raw);
          return (
            bd.getMonth() === currentMonth &&
            bd.getFullYear() === currentYear &&
            bd.getDate() >= w.minDay &&
            bd.getDate() <= w.maxDay
          );
        }).length;

        return { label: w.label, count, color: colors[idx % colors.length] };
      });

      const maxCount = Math.max(...counts.map((c) => c.count), 1);
      return counts.map((c) => ({
        label: c.label,
        height: Math.max(Math.round((c.count / maxCount) * 100), c.count > 0 ? 15 : 6),
        color: c.color,
        value: `${c.count} bookings`,
      }));
    }

    // Default: Last 7 Days (Mon to Sun ending today)
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const now = new Date();
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split("T")[0];
      last7Days.push({ iso, dayName: dayNames[d.getDay()] });
    }

    const counts = last7Days.map(({ iso, dayName }, idx) => {
      const count = bookingsList.filter((b) => {
        const raw = b?.createdAt || b?.scheduledAt;
        if (!raw) return false;
        try {
          return new Date(raw).toISOString().split("T")[0] === iso;
        } catch {
          return false;
        }
      }).length;

      return { label: dayName, count, color: colors[idx % colors.length] };
    });

    const maxCount = Math.max(...counts.map((c) => c.count), 1);
    return counts.map((c) => ({
      label: c.label,
      height: Math.max(Math.round((c.count / maxCount) * 100), c.count > 0 ? 15 : 6),
      color: c.color,
      value: `${c.count} bookings`,
    }));
  }, [bookingsData, timeRange]);

  const isInitialLoading =
    isUsersLoading ||
    isCoordinatorsLoading ||
    isReviewsLoading ||
    isBookingsLoading ||
    isQueriesLoading;

  if (isInitialLoading) {
    return <Loader fullPage={true} text="Loading Dashboard..." />;
  }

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
      <div className={styles.statsGrid}>
        {/* 1. Total Users */}
        <div className={styles.statCard}>
          <div className={styles.statCardHeader}>
            <span className={styles.statLabel}>Total Users</span>
            <div className={`${styles.iconWrapper} ${styles.iconUsers}`}>
              <Users size={20} strokeWidth={2.2} />
            </div>
          </div>
          <div className={styles.statCardBody}>
            <span className={styles.statValue}>{totalUsersCount}</span>
            <span className={styles.badgeSuccess}>Live</span>
          </div>
          <p className={styles.statSubtitle}>Registered platform users</p>
        </div>

        {/* 2. Total Coordinators */}
        <div className={styles.statCard}>
          <div className={styles.statCardHeader}>
            <span className={styles.statLabel}>Total Coordinators</span>
            <div className={`${styles.iconWrapper} ${styles.iconCoordinators}`}>
              <UserCheck size={20} strokeWidth={2.2} />
            </div>
          </div>
          <div className={styles.statCardBody}>
            <span className={styles.statValue}>{totalCoordinatorsCount}</span>
            <span className={styles.badgeSuccess}>Live</span>
          </div>
          <p className={styles.statSubtitle}>Verified field coordinators</p>
        </div>

        {/* 3. Total Review */}
        <div className={styles.statCard}>
          <div className={styles.statCardHeader}>
            <span className={styles.statLabel}>Total Review</span>
            <div className={`${styles.iconWrapper} ${styles.iconReview}`}>
              <Star size={20} strokeWidth={2.2} />
            </div>
          </div>
          <div className={styles.statCardBody}>
            <span className={styles.statValue}>{totalReviewsCount}</span>
            <span className={styles.badgeSuccess}>Live</span>
          </div>
          <p className={styles.statSubtitle}>Customer & coordinator feedback</p>
        </div>

        {/* 4. Total Revenue */}
        <div className={styles.statCard}>
          <div className={styles.statCardHeader}>
            <span className={styles.statLabel}>Total Revenue</span>
            <div className={`${styles.iconWrapper} ${styles.iconRevenue}`}>
              <IndianRupee size={20} strokeWidth={2.2} />
            </div>
          </div>
          <div className={styles.statCardBody}>
            <span className={styles.statValue}>{totalRevenueFormatted}</span>
            <span className={styles.badgeSuccess}>Live</span>
          </div>
          <p className={styles.statSubtitle}>Lifetime platform revenue</p>
        </div>
      </div>

      {/* Lower Section: Booking Trends + Real Active Queries */}
      <div className={styles.lowerGrid}>
        {/* Left: Real Booking Volume & Comparison */}
        <div className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleWrapper}>
              <h3 className={styles.panelTitle}>Booking Volume & Trends</h3>
              <p className={styles.panelSubtitle}>
                Real-time booking volume and scheduled deployments
              </p>
            </div>

            <div className={styles.filterGroup}>
              {/* Total Booking indicator right before filter */}
              <div className={styles.totalBookingsBadge}>
                <Calendar size={14} />
                <span>
                  Total Bookings: <strong>{totalBookingsCount}</strong>
                </span>
              </div>

              {/* 7 Days & Monthly Comparison Dropdown */}
              <select
                className={styles.dateSelect}
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
              >
                <option value="7_days">Last 7 Days</option>
                <option value="monthly_comp">Monthly Comparison</option>
                <option value="this_month">This Month (Weeks)</option>
              </select>
            </div>
          </div>

          <div className={styles.chartContainer}>
            <div className={styles.chartBarsWrapper}>
              {chartData.map((item, idx) => (
                <div key={idx} className={styles.barCol}>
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
          </div>
        </div>

        {/* Right: Active Queries Panel */}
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
                {activeQueriesCount} Ongoing
              </span>
            </div>

            <div className={styles.queryList}>
              {activeQueriesList.length > 0 ? (
                activeQueriesList.map((query, idx) => (
                  <div
                    key={query._id || idx}
                    className={styles.queryCard}
                    onClick={() => navigate("/queries")}
                    title="Click to view in Manage Queries"
                  >
                    <div className={styles.queryTop}>
                      <span className={styles.queryRef}>
                        {query.queryReference || `QR-${idx + 1}`}
                      </span>
                      <span className={styles.queryStatusPill}>
                        <span className={styles.pulsingAmberDot}></span>
                        {query.status || "ONGOING"}
                      </span>
                    </div>

                    <p className={styles.querySubject}>
                      {query.subject || "Customer query regarding service"}
                    </p>

                    <div className={styles.queryMeta}>
                      <span className={styles.queryRequester}>
                        {query.requesterId?.fullName || "GarunX User"} •{" "}
                        {query.requesterId?.role || "USER"}
                      </span>
                      <span>
                        {query.createdAt
                          ? new Date(query.createdAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                            })
                          : "Recent"}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.emptyQueryBox}>
                  <CheckCircle2 size={32} color="#10b981" />
                  <p className={styles.emptyQueryText}>No pending queries</p>
                  <span className={styles.emptyQuerySub}>
                    All customer & coordinator queries are resolved.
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
      </div>
    </div>
  );
};

export default Dashboard;
