import { isFeaturePathEnabled } from "./featureFlags";
import { matchesNavigationAccess, navigationAccess } from "./navigationAccess";

export const routeAccess = Object.freeze({
  ...navigationAccess,
  "/audit-logs/:id": ["audit.read"],
  "/users/:id": navigationAccess["/users"],
  "/coordinators/:id": navigationAccess["/coordinators"],
  "/family-tree/trees/:treeOwnerId": navigationAccess["/family-tree/trees"],
  "/family-tree/research-requests/:requestId": navigationAccess["/family-tree/research-requests"],
  "/booking/:id": navigationAccess["/bookings"],
  "/homepage-management/enquiries": ["user_query.read"],
  "/bookings/review": ["booking.read"],
  "/services/add": ["service.read", "service.create"],
  "/services/:id": navigationAccess["/services"],
  "/locations/add": ["location.read", "location.create"],
  "/locations/:id": navigationAccess["/locations"],
  "/packages/add": ["package.read", "package.create"],
  "/packages/:id": navigationAccess["/packages"],
  "/tiers/:id": navigationAccess["/tiers"],
  "/theme-setting": ["branding.update"],
  "/payments/refunds/:id": navigationAccess["/payments/refunds"],
  "/payments/transactions/:id": navigationAccess["/payments/transactions"],
  "/payments/wallets/:id": navigationAccess["/payments/wallets"],
  "/payments/withdrawals/:id": [
    "wallet.withdrawal.read",
    "finance.wallet_read",
    "finance.ledger_read",
  ],
});

export function isRouteAllowed(path, access) {
  if (!isFeaturePathEnabled(path) || !access.isReady || !Object.hasOwn(routeAccess, path)) {
    return false;
  }

  if (Object.hasOwn(navigationAccess, path)) {
    return matchesNavigationAccess(path, access);
  }

  const required = routeAccess[path];

  return required.length === 0 || access.canAll(required);
}

export function firstAllowedRoute(access, candidates = Object.keys(navigationAccess)) {
  return candidates.find((path) => isRouteAllowed(path, access)) || null;
}
