import React from "react";
import { Navigate, Link } from "react-router-dom";
import { usePermission } from "../../hooks/usePermission";
import { firstAllowedRoute, isRouteAllowed } from "../../config/routeAccess";
import styles from "./routeProtection.module.css";

function AccessState({ title, message, children }) {
  return (
    <section className={styles.panel} aria-live="polite">
      <h2>{title}</h2>
      <p>{message}</p>
      {children}
    </section>
  );
}

function PendingAccess({ access }) {
  if (access.error)
    return (
      <AccessState
        title="Unable to verify access"
        message="Your permissions could not be loaded. Please retry."
      >
        <button type="button" onClick={() => access.refreshAccess()} disabled={access.isRefreshing}>
          Retry
        </button>
      </AccessState>
    );
  return <AccessState title="Checking access" message="Loading your administrative permissions…" />;
}

export function AccessDenied() {
  return (
    <AccessState
      title="403 — Access Denied"
      message="You do not have permission to access this page. Contact your administrator if you need access."
    >
      <Link to="/admin">Go to an available page</Link>
    </AccessState>
  );
}

export function ProtectedPage({ path, children }) {
  const access = usePermission();
  if (!access.isReady) return <PendingAccess access={access} />;
  return isRouteAllowed(path, access) ? children : <AccessDenied />;
}

export function AuthorizedLanding({ candidates }) {
  const access = usePermission();
  if (!access.isReady) return <PendingAccess access={access} />;
  const destination = firstAllowedRoute(access, candidates);
  return destination ? (
    <Navigate to={destination} replace />
  ) : (
    <AccessState
      title="No available pages"
      message="No pages in this section are available to your account."
    >
      <Link to="/">Go to home</Link>
    </AccessState>
  );
}
