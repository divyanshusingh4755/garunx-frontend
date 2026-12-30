import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../hooks/useAuth";
import { getMyAccess } from "../api/endpoints/rbac";
import { PermissionContext } from "./permissionContext";

export function PermissionProvider({ children }) {
  const { token, role, sessionKey } = useAuth();
  const enabled = Boolean(token && role?.toUpperCase() === "ADMIN");
  const query = useQuery({
    queryKey: ["rbac", "my-access", sessionKey],
    queryFn: ({ signal }) => getMyAccess(signal),
    enabled,
    staleTime: 0,
    refetchInterval: 30000,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    retry: false,
  });
  // Never retain grants after a failed access refresh or a session change.
  const access =
    enabled && query.isSuccess && !query.isError && !query.isPlaceholderData ? query.data : null;
  const capabilities = useMemo(() => new Set(access?.capabilities || []), [access]);
  const permissions = useMemo(() => new Set(access?.permissions || []), [access]);
  const canAccess = useCallback(
    (key) => typeof key === "string" && capabilities.has(key),
    [capabilities],
  );
  const canAny = useCallback(
    (keys) => Array.isArray(keys) && keys.length > 0 && keys.some(canAccess),
    [canAccess],
  );
  const canAll = useCallback(
    (keys) => Array.isArray(keys) && keys.length > 0 && keys.every(canAccess),
    [canAccess],
  );
  const hasPermission = useCallback((key) => permissions.has(key), [permissions]);
  const refreshAccess = useCallback(
    () => (enabled ? query.refetch() : Promise.resolve()),
    [enabled, query],
  );
  const value = {
    access,
    canAccess,
    canAny,
    canAll,
    hasPermission,
    refreshAccess,
    isSuperAdmin: access?.isSuperAdmin === true,
    isReady: Boolean(access),
    isLoading: enabled && !access && !query.isError,
    isRefreshing: enabled && query.isFetching,
    error: enabled ? query.error : null,
  };
  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}
