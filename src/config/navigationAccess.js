import { isFeaturePathEnabled } from "./featureFlags";
// Stable capability IDs, not role names or dynamically assigned permission keys.
// Personal notifications are authenticated self-service, not an admin capability.
export const navigationAccess = Object.freeze({
  "/audit-logs": ["audit.read"],
  "/dashboard": [
    "user.read",
    "coordinator.read",
    "review.read_all",
    "booking.read",
    "user_query.read",
    "family_tree.read_any",
    "family_research.read",
    "finance.overview_read",
    "finance.refund_read",
    "service.read",
    "package.read",
    "tier.read",
    "location.read",
    "city.read",
    "state.read",
    "referral_reward.read",
    "coupon.read",
    "audit.read",
  ],
  "/users": ["user.read"],
  "/coordinators": ["coordinator.read"],
  "/family-tree/trees": ["family_tree.read_any"],
  "/family-tree/research-requests": ["family_research.read"],
  "/family-tree/research-refunds": ["family_research.read"],
  "/family-tree/research-pricing": ["family_research.pricing_read"],
  "/locations": ["location.read"],
  "/cities": ["city.read"],
  "/states": ["state.read"],
  "/tiers": ["tier.read"],
  "/categories": ["category.read"],
  "/items": ["component_item.read"],
  "/products": ["component.read"],
  "/services": ["service.read"],
  "/packages": ["package.read"],
  "/bookings": ["booking.read"],
  "/bookings/settings": ["booking.config_read"],
  "/banner": ["banner.read"],
  "/homepage-management": ["branding.read"],
  "/policy": ["policy.read"],
  "/rbac/roles": ["rbac.read"],
  "/rbac/permissions": ["rbac.read"],
  "/rbac/users": ["admin.read"],
  "/rbac/applications": ["admin.create"],
  "/coupons": ["coupon.read"],
  "/tax-management": ["tax_profile.read"],
  "/manage-reviews": ["review.read_all"],
  "/queries": ["user_query.read"],
  "/payments/overview": ["finance.overview_read"],
  "/payments/bookings": ["booking.read"],
  "/payments/wallets": ["finance.wallet_read"],
  "/payments/transactions": ["finance.ledger_read"],
  "/payments/withdrawals": ["wallet.withdrawal.read"],
  "/payments/incidents": ["finance.refund_read"],
  "/payments/refunds": ["finance.refund_read"],
  "/faq": ["faq.read"],
  "/query-reason": ["faq.read"],
  "/notifications": [],
  "/notifications/templates": ["notifications.manage_templates"],
});

export function matchesNavigationAccess(path, access) {
  if (!access.isReady || !Object.hasOwn(navigationAccess, path)) {
    return false;
  }

  const required = navigationAccess[path];

  if (required.length === 0) {
    return true;
  }

  if (path === "/dashboard") {
    return (
      access.canAny(
        required.filter((key) => key !== "audit.read" || isFeaturePathEnabled("/audit-logs")),
      ) || access.canAll(["wallet.withdrawal.read", "wallet.withdrawal.approve"])
    );
  }

  return access.canAll(required);
}

export function filterNavigation(items, access) {
  if (!access.isReady) {
    return [];
  }

  const allowed = (path) => isFeaturePathEnabled(path) && matchesNavigationAccess(path, access);

  return items.flatMap((item) => {
    if (!item.hasDropdown) {
      return allowed(item.path) ? [item] : [];
    }

    const subItems = item.subItems.filter((sub) => allowed(sub.path));

    return subItems.length ? [{ ...item, subItems }] : [];
  });
}
