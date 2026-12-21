import { isFeaturePathEnabled } from './featureFlags';
// Stable capability IDs, not role names or dynamically assigned permission keys.
// Personal notifications are authenticated self-service, not an admin capability.
export const navigationAccess = Object.freeze({
  '/audit-logs': ['audit.read'],
  '/dashboard': ['user.read', 'review.read_all', 'booking.read', 'user_query.read'],
  '/users': ['user.read'], '/coordinators': ['coordinator.read'],
  '/family-tree/trees': ['family_tree.read_any'],
  '/family-tree/research-requests': ['family_research.read'],
  '/family-tree/research-refunds': ['family_research.read'],
  '/family-tree/research-pricing': ['family_research.read'],
  '/locations': ['location.read'], '/cities': ['city.read'], '/states': ['state.read'],
  '/tiers': ['tier.read'], '/categories': ['category.read'], '/items': ['component_item.read'],
  '/products': ['component.read'], '/services': ['service.read'], '/packages': ['package.read'],
  '/bookings': ['booking.read'], '/banner': ['banner.read'], '/policy': ['policy.read'],
  '/rbac/roles': ['rbac.read'], '/rbac/permissions': ['rbac.read'],
  '/rbac/users': ['rbac.read', 'user.read'], '/rbac/applications': ['admin.create'],
  '/coupons': ['coupon.read'], '/tax-management': ['tax_profile.read'],
  '/manage-reviews': ['review.read_all'], '/queries': ['user_query.read'],
  '/payments/overview': ['finance.overview_read'], '/payments/bookings': ['booking.read'],
  '/payments/wallets': ['finance.wallet_read'], '/payments/transactions': ['finance.ledger_read'],
  '/payments/withdrawals': ['wallet.withdrawal.read'], '/payments/refunds': ['finance.refund_read'],
  '/faq': ['faq.read'], '/query-reason': ['faq.read'],
  '/notifications': [], '/notifications/templates': ['notifications.manage_templates'],
});

export function filterNavigation(items, { isReady, canAll }) {
  if (!isReady) return [];
  const allowed = path => isFeaturePathEnabled(path) && Object.hasOwn(navigationAccess, path) &&
    (navigationAccess[path].length === 0 || canAll(navigationAccess[path]));
  return items.flatMap(item => {
    if (!item.hasDropdown) return allowed(item.path) ? [item] : [];
    const subItems = item.subItems.filter(sub => allowed(sub.path));
    return subItems.length ? [{ ...item, subItems }] : [];
  });
}
