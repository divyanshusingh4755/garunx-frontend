import { useQuery } from "@tanstack/react-query";

import { useAuth } from "./useAuth";
import { usePermission } from "./usePermission";

import {
  fetchDashboardActions,
  fetchDashboardBookingAnalytics,
  fetchDashboardCatalogueAnalytics,
  fetchDashboardCoordinatorAnalytics,
  fetchDashboardEngagementAnalytics,
  fetchDashboardFamilyAnalytics,
  fetchDashboardFinancialAnalytics,
  fetchDashboardRecentActivity,
  fetchDashboardSummary,
} from "../services/dashboardServices";
import { DASHBOARD_ACTIONS } from "../pages/Dashboard/dashboardActions";
import { buildDashboardBookingBuckets } from "../pages/Dashboard/dashboardBuckets";

export const SUMMARY_CAPABILITIES = [
  "user.read",
  "coordinator.read",
  "booking.read",
  "family_research.read",
  "family_tree.read_any",
  "user_query.read",
  "review.read_all",
];

export function useDashboardSummary(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const allowedCapabilities = SUMMARY_CAPABILITIES.filter(
    (capability) => isReady && canAccess(capability),
  ).sort();

  return useQuery({
    queryKey: ["dashboard", "summary", sessionKey, allowedCapabilities],

    queryFn: ({ signal }) => fetchDashboardSummary(signal),

    enabled: enabled && isReady && allowedCapabilities.length > 0,

    staleTime: 30000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export function useDashboardBookingAnalytics(range, enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const allowed = isReady && canAccess("booking.read");

  const buckets = range ? buildDashboardBookingBuckets(range) : [];

  return useQuery({
    queryKey: ["dashboard", "booking-analytics", sessionKey, range?.fromDate, range?.toDate],

    queryFn: ({ signal }) => fetchDashboardBookingAnalytics(buckets, signal),

    enabled: enabled && allowed && buckets.length > 0,

    staleTime: 60000,

    gcTime: 300000,

    retry: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: true,
  });
}

export function useDashboardFinancialAnalytics(range, enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const allowed = isReady && canAccess("finance.overview_read");

  return useQuery({
    queryKey: ["dashboard", "financial-analytics", sessionKey, range?.startDate, range?.endDate],

    queryFn: ({ signal }) => fetchDashboardFinancialAnalytics(range, signal),

    enabled: enabled && allowed && Boolean(range?.startDate && range?.endDate),

    staleTime: 120000,

    gcTime: 300000,

    retry: false,

    refetchOnWindowFocus: false,

    refetchOnReconnect: true,
  });
}

export function useDashboardActions(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const authorizedKeys = isReady
    ? DASHBOARD_ACTIONS.filter((item) =>
        item.permissions.every((permission) => canAccess(permission)),
      ).map((item) => item.key)
    : [];

  return useQuery({
    queryKey: ["dashboard", "actions", sessionKey, authorizedKeys],

    queryFn: ({ signal }) => fetchDashboardActions(signal, authorizedKeys),

    enabled: enabled && isReady && authorizedKeys.length > 0,

    staleTime: 30000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export function useDashboardCoordinatorAnalytics(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const canReadCoordinators = isReady && canAccess("coordinator.read");

  const canReadBookings = isReady && canAccess("booking.read");

  const canReadLocations = isReady && canAccess("location.read");

  return useQuery({
    queryKey: [
      "dashboard",
      "coordinator-analytics",
      sessionKey,
      canReadCoordinators,
      canReadBookings,
      canReadLocations,
    ],

    queryFn: ({ signal }) => fetchDashboardCoordinatorAnalytics(signal),

    enabled: enabled && canReadCoordinators,

    staleTime: 60000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export function useDashboardFamilyAnalytics(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const canReadTrees = isReady && canAccess("family_tree.read_any");

  const canReadResearch = isReady && canAccess("family_research.read");

  const canReadFinance = isReady && canAccess("finance.overview_read");

  const canReadRefunds = isReady && canAccess("finance.refund_read");

  return useQuery({
    queryKey: [
      "dashboard",
      "family-analytics",
      sessionKey,
      canReadTrees,
      canReadResearch,
      canReadFinance,
      canReadRefunds,
    ],

    queryFn: ({ signal }) => fetchDashboardFamilyAnalytics(signal),

    enabled: enabled && isReady && (canReadTrees || canReadResearch),

    staleTime: 60000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export const ACTIVITY_CAPABILITIES = [
  "booking.read",
  "user.read",
  "coordinator.read",
  "finance.overview_read",
  "finance.refund_read",
  "family_research.read",
  "audit.read",
];

export function useDashboardRecentActivity(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const permissions = ACTIVITY_CAPABILITIES.map((capability) => isReady && canAccess(capability));

  return useQuery({
    queryKey: ["dashboard", "recent-activity", sessionKey, ...permissions],

    queryFn: ({ signal }) => fetchDashboardRecentActivity(signal),

    enabled: enabled && isReady && permissions.some(Boolean),

    staleTime: 30000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export const ENGAGEMENT_CAPABILITIES = [
  "review.read_all",
  "user_query.read",
  "referral_reward.read",
  "coupon.read",
];

const ENGAGEMENT_QUERY_CAPABILITIES = [...ENGAGEMENT_CAPABILITIES, "booking.read"];

export function useDashboardEngagementAnalytics(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const permissions = ENGAGEMENT_QUERY_CAPABILITIES.map(
    (capability) => isReady && canAccess(capability),
  );

  return useQuery({
    queryKey: ["dashboard", "engagement-analytics", sessionKey, ...permissions],

    queryFn: ({ signal }) => fetchDashboardEngagementAnalytics(signal),

    enabled:
      enabled && isReady && ENGAGEMENT_CAPABILITIES.some((capability) => canAccess(capability)),

    staleTime: 30000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}

export const CATALOGUE_CAPABILITIES = [
  "service.read",
  "package.read",
  "tier.read",
  "location.read",
  "city.read",
  "state.read",
];

const CATALOGUE_QUERY_CAPABILITIES = [
  ...CATALOGUE_CAPABILITIES,
  "booking.read",
  "coordinator.read",
];

export function useDashboardCatalogueAnalytics(enabled = true) {
  const { sessionKey } = useAuth();

  const { isReady, canAccess } = usePermission();

  const permissions = CATALOGUE_QUERY_CAPABILITIES.map(
    (capability) => isReady && canAccess(capability),
  );

  return useQuery({
    queryKey: ["dashboard", "catalogue-analytics", sessionKey, ...permissions],

    queryFn: ({ signal }) => fetchDashboardCatalogueAnalytics(signal),

    enabled:
      enabled && isReady && CATALOGUE_CAPABILITIES.some((capability) => canAccess(capability)),

    staleTime: 60000,

    retry: false,

    refetchOnWindowFocus: true,
  });
}
