import { usePermission } from "../../hooks/usePermission";
export default function PermissionGuard({
  capability,
  capabilities,
  match = "ALL",
  children,
  fallback = null,
}) {
  const { isReady, canAccess, canAny, canAll } = usePermission();
  const allowed =
    isReady &&
    (capability
      ? canAccess(capability)
      : match === "ANY"
        ? canAny(capabilities)
        : match === "ALL" && canAll(capabilities));
  return allowed ? children : fallback;
}
