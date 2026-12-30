// Vite build-time flags. Audit Logs is hidden unless explicitly enabled.
export const featureFlags = Object.freeze({
  auditLogs: import.meta.env.VITE_ENABLE_AUDIT_LOGS === "true",
});

export function isFeaturePathEnabled(path) {
  return (
    featureFlags.auditLogs || !(typeof path === "string" && /^\/audit-logs(?:\/|$)/.test(path))
  );
}

export function isMenuFeatureEnabled(item) {
  return isFeaturePathEnabled(item.path) && isFeaturePathEnabled(item.id);
}
