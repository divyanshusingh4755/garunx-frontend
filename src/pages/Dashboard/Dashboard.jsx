import { readBookingFinancials } from "./dashboardContracts.mjs";
import { createElement, lazy, Suspense, useRef, useState } from "react";
import {
  LayoutDashboard,
  CalendarCheck,
  IndianRupee,
  Users,
  Network,
  Package,
  MessageSquare,
  Activity,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { usePermission } from "../../hooks/usePermission";
import { isFeaturePathEnabled } from "../../config/featureFlags";
import {
  useDashboardSummary,
  SUMMARY_CAPABILITIES,
  useDashboardActions,
  useDashboardBookingAnalytics,
  useDashboardFinancialAnalytics,
  useDashboardCoordinatorAnalytics,
  useDashboardFamilyAnalytics,
  useDashboardCatalogueAnalytics,
  useDashboardEngagementAnalytics,
  useDashboardRecentActivity,
  ACTIVITY_CAPABILITIES,
  CATALOGUE_CAPABILITIES,
  ENGAGEMENT_CAPABILITIES,
} from "../../hooks/useDashboardQueries";
import { DASHBOARD_ACTIONS } from "./dashboardActions";
import { DEFAULT_DASHBOARD_PERIOD, getDashboardDateRange } from "./dashboardFilters";
import { refreshDashboardQueries } from "./dashboardPerformance";
import SummaryCards from "./components/SummaryCards";
import ActionRequired from "./components/ActionRequired";
import DashboardFilters from "./components/DashboardFilters";
import DashboardSectionLoader from "./components/DashboardSectionLoader";
import styles from "./dashboard.module.css";
import shell from "./dashboardShell.module.css";

const BookingAnalytics = lazy(() => import("./components/BookingAnalytics"));
const FinancialAnalytics = lazy(() => import("./components/FinancialAnalytics"));
const CoordinatorAnalytics = lazy(() => import("./components/CoordinatorAnalytics"));
const FamilyAnalytics = lazy(() => import("./components/FamilyAnalytics"));
const CatalogueAnalytics = lazy(() => import("./components/CatalogueAnalytics"));
const EngagementAnalytics = lazy(() => import("./components/EngagementAnalytics"));
const RecentActivity = lazy(() => import("./components/RecentActivity"));

const VIEWS = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    description: "A snapshot of your platform and the tasks that need your attention.",
  },
  {
    id: "bookings",
    label: "Bookings",
    icon: CalendarCheck,
    description: "Track booking volumes, payment status and service delivery.",
  },
  {
    id: "finance",
    label: "Finance",
    icon: IndianRupee,
    description: "Review collections, refunds, wallets and financial trends.",
  },
  {
    id: "coordinators",
    label: "Coordinators",
    icon: Users,
    description: "Monitor coordinator readiness, performance and coverage.",
  },
  {
    id: "family",
    label: "Family & research",
    icon: Network,
    description: "Understand family tree activity and research requests.",
  },
  {
    id: "catalogue",
    label: "Catalogue",
    icon: Package,
    description: "Review services, packages, locations and booking demand.",
  },
  {
    id: "engagement",
    label: "Engagement",
    icon: MessageSquare,
    description: "Explore customer feedback, support and marketing performance.",
  },
  {
    id: "activity",
    label: "Activity",
    icon: Activity,
    description: "See the latest platform and administrative activity.",
  },
];

function hasPartialError(data) {
  const sections = data?.data ?? data;
  const financialSection = sections?.bookingFinancials ?? sections?.financials;
  if (
    financialSection &&
    financialSection.status !== "forbidden" &&
    readBookingFinancials(financialSection).status !== "complete"
  )
    return true;
  return Boolean(
    sections &&
    typeof sections === "object" &&
    Object.values(sections).some((section) => section?.status === "error"),
  );
}

export default function Dashboard() {
  const { isReady, canAccess, error: accessError, refreshAccess } = usePermission();
  const any = (capabilities) => isReady && capabilities.some((capability) => canAccess(capability));
  const canReadSummary = any(SUMMARY_CAPABILITIES);
  const canReadActions =
    isReady &&
    DASHBOARD_ACTIONS.some(
      (action) =>
        isFeaturePathEnabled(action.path) &&
        action.permissions.every((permission) => canAccess(permission)),
    );
  const allowed = {
    overview: canReadSummary || canReadActions,
    bookings: any(["booking.read"]),
    finance: any(["finance.overview_read"]),
    coordinators: any(["coordinator.read"]),
    family: any(["family_tree.read_any", "family_research.read"]),
    catalogue: any(CATALOGUE_CAPABILITIES),
    engagement: any(ENGAGEMENT_CAPABILITIES),
    activity: any(
      ACTIVITY_CAPABILITIES.filter(
        (key) => key !== "audit.read" || isFeaturePathEnabled("/audit-logs"),
      ),
    ),
  };
  const tabs = VIEWS.filter((view) => allowed[view.id]);
  const [selected, setSelected] = useState("overview");
  const active = tabs.find((view) => view.id === selected) || tabs[0];
  const [dateRange, setDateRange] = useState(() => getDashboardDateRange(DEFAULT_DASHBOARD_PERIOD));
  const [refreshing, setRefreshing] = useState(false);
  const refreshLock = useRef(false);
  const isActive = (id) => active?.id === id;
  const summary = useDashboardSummary(isActive("overview"));
  const actions = useDashboardActions(isActive("overview") && canReadActions);
  const bookings = useDashboardBookingAnalytics(dateRange, isActive("bookings"));
  const finance = useDashboardFinancialAnalytics(dateRange, isActive("finance"));
  const coordinators = useDashboardCoordinatorAnalytics(isActive("coordinators"));
  const family = useDashboardFamilyAnalytics(isActive("family"));
  const catalogue = useDashboardCatalogueAnalytics(isActive("catalogue"));
  const engagement = useDashboardEngagementAnalytics(isActive("engagement"));
  const activity = useDashboardRecentActivity(isActive("activity"));
  const queries = {
    overview: [canReadSummary && summary, canReadActions && actions].filter(Boolean),
    bookings: [bookings],
    finance: [finance],
    coordinators: [coordinators],
    family: [family],
    catalogue: [catalogue],
    engagement: [engagement],
    activity: [activity],
  };
  const activeQueries = active ? queries[active.id] : [];
  const lastUpdated = Math.min(...activeQueries.map((query) => query.dataUpdatedAt || 0));
  const hasError = activeQueries.some((query) => query.isError);
  const financialMissing = (query, section) =>
    Boolean(
      query.data &&
      canAccess("booking.read") &&
      readBookingFinancials(section).status !== "complete",
    );
  const hasPartial =
    activeQueries.some((query) => hasPartialError(query.data)) ||
    (isActive("overview") && financialMissing(summary, summary.data?.data?.bookingFinancials)) ||
    (isActive("bookings") && financialMissing(bookings, bookings.data?.financials));
  const updating = activeQueries.some((query) => query.isFetching);
  const refresh = async () => {
    if (refreshLock.current || !activeQueries.length) return;
    refreshLock.current = true;
    setRefreshing(true);
    try {
      const results = await refreshDashboardQueries(activeQueries);
      if (
        results.some(
          (result) =>
            result.status === "rejected" ||
            hasPartialError(result.value?.data) ||
            (canAccess("booking.read") &&
              result.value?.data &&
              (result.value.data.data?.bookings
                ? readBookingFinancials(result.value.data.data.bookingFinancials).status !==
                  "complete"
                : result.value.data.summary && isActive("bookings")
                  ? readBookingFinancials(result.value.data.financials).status !== "complete"
                  : false)),
        )
      )
        toast.error("Some data could not be refreshed.");
      else toast.success("Dashboard updated");
    } catch {
      toast.error("Unable to refresh dashboard.");
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  };
  if (!isReady && accessError)
    return (
      <div className={shell.empty}>
        <h1>Dashboard</h1>
        <p>Unable to verify dashboard access.</p>
        <button type="button" className={shell.refresh} onClick={refreshAccess}>
          Retry
        </button>
      </div>
    );
  if (!isReady)
    return (
      <div className={styles.container}>
        <DashboardSectionLoader />
      </div>
    );
  if (!active)
    return (
      <div className={shell.empty}>
        <h1>Dashboard</h1>
        <p>You do not have access to dashboard analytics.</p>
      </div>
    );

  return (
    <div className={`${styles.container} ${shell.dashboard}`}>
      <header className={shell.header}>
        <div>
          <h1>Dashboard</h1>
          <p>{active.description}</p>
        </div>
        <div className={shell.headerActions}>
          <span className={shell.updated} aria-live="polite">
            {updating
              ? "Updating…"
              : hasError || hasPartial
                ? "Some data unavailable"
                : lastUpdated > 0 && Number.isFinite(lastUpdated)
                  ? "Updated " +
                    new Date(lastUpdated).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata",
                      hour: "numeric",
                      minute: "2-digit",
                    }) +
                    " IST"
                  : "Not yet updated"}
          </span>
          <button
            type="button"
            className={shell.refresh}
            onClick={refresh}
            disabled={refreshing || updating}
          >
            <RefreshCw size={16} className={updating || refreshing ? styles.spinning : ""} />
            Refresh
          </button>
        </div>
      </header>
      <nav className={shell.navigation} aria-label="Dashboard sections">
        {tabs.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className={shell.navButton}
            aria-pressed={isActive(id)}
            onClick={() => setSelected(id)}
          >
            {createElement(icon, { size: 17, "aria-hidden": "true" })}
            {label}
          </button>
        ))}
      </nav>
      {hasError && (
        <div className={shell.error} role="alert">
          <AlertCircle size={18} />
          <span>
            Some dashboard data could not be loaded.{" "}
            {activeQueries.some((query) => query.isError && query.data)
              ? "Last available values are shown where available. "
              : ""}
            Use Refresh to try again.
          </span>
        </div>
      )}
      {["bookings", "finance"].includes(active.id) && (
        <DashboardFilters
          key={active.id}
          value={dateRange}
          onChange={setDateRange}
          disabled={refreshing}
        />
      )}
      <section className={shell.content} aria-label={active.label + " analytics"}>
        <Suspense fallback={<DashboardSectionLoader />}>
          {isActive("overview") && (
            <>
              {canReadSummary && <SummaryCards query={summary} />}
              {canReadActions && <ActionRequired query={actions} />}
            </>
          )}
          {isActive("bookings") && <BookingAnalytics query={bookings} dateRange={dateRange} />}
          {isActive("finance") && <FinancialAnalytics query={finance} dateRange={dateRange} />}
          {isActive("coordinators") && <CoordinatorAnalytics query={coordinators} />}
          {isActive("family") && <FamilyAnalytics query={family} />}
          {isActive("catalogue") && <CatalogueAnalytics query={catalogue} />}
          {isActive("engagement") && <EngagementAnalytics query={engagement} />}
          {isActive("activity") && <RecentActivity query={activity} />}
        </Suspense>
      </section>
    </div>
  );
}
