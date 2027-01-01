import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../../hooks/usePermission";
import axiosInstance from "../../../api/axiosInstance";
import { fetchAllPermissions } from "../../../services/rbacServices";
import { collectListing } from "../../listingCollection";
import common from "../../../styles/manageLayout.module.css";
import styles from "./policyMappings.module.css";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";

export default function PolicyMappings({ onBack }) {
  const { isSuperAdmin, canAccess, refreshAccess, access } = usePermission();
  const allowed = isSuperAdmin && canAccess("rbac.manage");
  const client = useQueryClient();
  const [draft, setDraft] = useState(null);
  const {
    search,
    debouncedSearch: appliedSearch,
    setSearch,
    submitSearch,
  } = useDebouncedSearch({ delay: 400 });
  const {
    search: permissionSearch,
    debouncedSearch: appliedPermissionSearch,
    setSearch: setPermissionSearch,
    submitSearch: submitPermissionSearch,
    clearSearch: clearPermissionSearch,
  } = useDebouncedSearch({
    delay: 400,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const policies = useQuery({
    queryKey: ["rbac", "policies", access?.userId],
    enabled: allowed,
    retry: false,
    queryFn: async () => {
      const { data } = await axiosInstance.get("/rbac/policies", { timeout: 20000 });
      if (data?.success !== true || !Array.isArray(data.data))
        throw new Error("Invalid policy response");
      return data.data;
    },
  });
  const permissions = useQuery({
    queryKey: ["rbac", "mapping-permissions", access?.userId],
    enabled: allowed,
    retry: false,
    queryFn: () => collectListing(fetchAllPermissions, { isActive: true }),
  });
  const active = (permissions.data || []).filter(
    (p) => p.isActive === true && typeof p.key === "string",
  );
  const activeKeys = new Set(active.map((p) => p.key));
  const valid =
    draft &&
    draft.requiredPermissions.length > 0 &&
    draft.requiredPermissions.length <= 100 &&
    draft.requiredPermissions.every((k) => activeKeys.has(k));
  async function save(e) {
    e.preventDefault();
    if (!allowed || busy || !valid || draft.isProtected || policies.isError || permissions.isError)
      return;
    if (
      !window.confirm(
        "Save this policy? It changes access for all non-super administrators using this capability.",
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data } = await axiosInstance.put(
        `/rbac/policies/${encodeURIComponent(draft.capability)}`,
        {
          requiredPermissions: draft.requiredPermissions,
          matchType: draft.matchType,
          isActive: draft.isActive,
        },
        { timeout: 20000 },
      );
      if (data?.success !== true) throw new Error(data?.message || "Save failed");
      setDraft(null);
      setNotice("Policy saved. Other sessions refresh their effective access automatically.");
      await client.invalidateQueries({ queryKey: ["rbac", "policies"] });
      await refreshAccess();
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Unable to save policy");
    } finally {
      setBusy(false);
    }
  }
  if (!allowed) return null;
  return (
    <div className={common.pageContainer}>
      <div className={common.header}>
        <h1 className={common.title}>Permission Mapping</h1>
        <button className={common.primaryBtn} onClick={onBack}>
          Back to Permissions
        </button>
      </div>
      <div className={styles.panel}>
        <p>
          Map existing application capabilities to active permission keys. ANY requires at least one
          selected permission; ALL requires every selected permission. Saving replaces the current
          mapping. Disabling a policy denies this capability to non-super administrators.
        </p>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {(policies.isError || permissions.isError) && (
          <div role="alert">
            Unable to load authorization data.{" "}
            <button
              onClick={() => {
                policies.refetch();
                permissions.refetch();
              }}
            >
              Retry
            </button>
          </div>
        )}
        {(policies.isLoading || permissions.isLoading) && <p>Loading authorization data…</p>}
        {!policies.isError &&
          !permissions.isError &&
          policies.isSuccess &&
          permissions.isSuccess && (
            <>
              <SearchInput
                value={search}
                onChange={setSearch}
                onSearch={submitSearch}
                ariaLabel="Search capabilities or permissions"
              />
              <div className={styles.tableWrap}>
                <table data-admin-table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Capability</th>
                      <th>Required permissions</th>
                      <th>Match</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policies.data
                      .filter((p) =>
                        [p.capability, ...p.requiredPermissions]
                          .join(" ")
                          .toLowerCase()
                          .includes(appliedSearch.toLowerCase()),
                      )
                      .map((p) => (
                        <tr key={p.capability}>
                          <td>{p.capability}</td>
                          <td>{p.requiredPermissions.join(", ")}</td>
                          <td>{p.matchType}</td>
                          <td>
                            {p.isProtected
                              ? "Protected"
                              : !p.isActive
                                ? "Disabled"
                                : p.isDefault
                                  ? "Default"
                                  : "Custom"}
                          </td>
                          <td>
                            <button
                              disabled={p.isProtected || busy}
                              onClick={() => {
                                setDraft({ ...p, requiredPermissions: [...p.requiredPermissions] });
                                clearPermissionSearch();
                                setError("");
                              }}
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        {draft && (
          <form className={styles.editor} onSubmit={save}>
            <h2>Edit {draft.capability}</h2>
            <fieldset disabled={busy || policies.isError || permissions.isError}>
              <label>
                Match rule{" "}
                <select
                  value={draft.matchType}
                  onChange={(e) => setDraft((d) => ({ ...d, matchType: e.target.value }))}
                >
                  <option>ALL</option>
                  <option>ANY</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => setDraft((d) => ({ ...d, isActive: e.target.checked }))}
                />{" "}
                Policy enabled
              </label>
              <p>Selected permissions ({draft.requiredPermissions.length})</p>
              {draft.requiredPermissions.map((k) => (
                <div key={k}>
                  {k}
                  {!activeKeys.has(k) && " (inactive or unavailable)"}{" "}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        requiredPermissions: d.requiredPermissions.filter((x) => x !== k),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <SearchInput
                value={permissionSearch}
                onChange={setPermissionSearch}
                onSearch={submitPermissionSearch}
                ariaLabel="Find active permission"
                fullWidth
              />
              <div className={styles.options}>
                {active
                  .filter((p) =>
                    `${p.key} ${p.name}`
                      .toLowerCase()
                      .includes(appliedPermissionSearch.toLowerCase()),
                  )
                  .map((p) => (
                    <label key={p.key}>
                      <input
                        type="checkbox"
                        checked={draft.requiredPermissions.includes(p.key)}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            requiredPermissions: e.target.checked
                              ? [...new Set([...d.requiredPermissions, p.key])]
                              : d.requiredPermissions.filter((k) => k !== p.key),
                          }))
                        }
                      />
                      {p.key} — {p.name}
                    </label>
                  ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    requiredPermissions: [d.capability],
                    matchType: "ALL",
                    isActive: true,
                  }))
                }
              >
                Use default mapping
              </button>
              {!valid && <p role="alert">Select 1–100 active permissions before saving.</p>}
            </fieldset>
            <div className={styles.actions}>
              <button type="button" disabled={busy} onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button
                className={common.primaryBtn}
                disabled={busy || !valid || policies.isError || permissions.isError}
                type="submit"
              >
                {busy ? "Saving…" : "Save mapping"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
