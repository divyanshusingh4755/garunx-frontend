import { isMenuFeatureEnabled } from "../../../config/featureFlags";
import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../../hooks/usePermission";
import { defaults, icons, useMenus } from "../../../config/dynamicMenus";
import axios from "../../../api/axiosInstance";
import styles from "./policyMappings.module.css";
export default function MenuManagement({ onBack }) {
  const access = usePermission(),
    query = useMenus(access),
    client = useQueryClient();
  const [draft, setDraft] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const rows = draft ?? query.data ?? [];
  const allowed = access.isSuperAdmin && access.canAccess("rbac.manage");
  // Keep hidden rows in the full draft and save payload, including on restore.
  const restoreDefaults = () =>
    setDraft([
      ...defaults.filter(isMenuFeatureEnabled).map((m) => ({ ...m })),
      ...rows.filter((m) => !isMenuFeatureEnabled(m)),
      ...rows.filter(
        (m) =>
          !m.path &&
          rows.some((r) => !isMenuFeatureEnabled(r) && r.parentId === m.id) &&
          !defaults.some((d) => d.id === m.id),
      ),
      ...defaults
        .filter(
          (m) => !isMenuFeatureEnabled(m) && !rows.some((r) => r.id === m.id || r.path === m.path),
        )
        .map((m) => ({ ...m, enabled: false })),
    ]);
  const edit = (id, patch) => setDraft(rows.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  async function save() {
    if (
      !allowed ||
      busy ||
      !draft ||
      !window.confirm("Publish menu configuration for all administrators?")
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const { data } = await axios.put("/rbac/menus", { items: draft }, { timeout: 20000 });
      if (!data?.success) throw new Error("Save failed");
      client.setQueryData(["rbac", "menus", access.access?.userId], data.data);
      setDraft(null);
      setMessage("Menu configuration saved.");
    } catch (e) {
      setMessage(e.response?.data?.message || e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!allowed) return null;
  return (
    <section className={styles.container}>
      <button onClick={onBack}>Back to Permissions</button>
      <h2>Menu Management</h2>
      <p>
        Configure sidebar presentation. Existing route permissions always apply; additional
        capabilities only restrict visibility.
      </p>
      {query.isError && (
        <p>
          Unable to load menus. <button onClick={() => query.refetch()}>Retry</button>
        </p>
      )}
      {query.isLoading && <p>Loading menus…</p>}
      {message && <p role="status">{message}</p>}
      <fieldset disabled={busy || query.isError || query.isLoading}>
        <button onClick={restoreDefaults}>Restore defaults</button>{" "}
        <button
          onClick={() =>
            setDraft([
              ...rows,
              {
                id: crypto.randomUUID(),
                name: "New group",
                icon: icons[0],
                path: null,
                parentId: null,
                order: rows.length,
                enabled: true,
                capabilities: [],
              },
            ])
          }
        >
          Add group
        </button>{" "}
        <button disabled={!draft} onClick={save}>
          Save configuration
        </button>
        <div style={{ overflowX: "auto" }}>
          <table data-admin-table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {[
                  "Name",
                  "Destination",
                  "Icon",
                  "Parent",
                  "Order",
                  "Visible",
                  "Additional capabilities (ALL)",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.filter(isMenuFeatureEnabled).map((m) => (
                <tr key={m.id}>
                  <td>
                    <input
                      aria-label="Menu name"
                      value={m.name}
                      maxLength={80}
                      onChange={(e) => edit(m.id, { name: e.target.value })}
                    />
                  </td>
                  <td>{m.path ?? "Group"}</td>
                  <td>
                    <select
                      aria-label="Icon"
                      value={m.icon}
                      onChange={(e) => edit(m.id, { icon: e.target.value })}
                    >
                      {icons.map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label="Parent"
                      disabled={!m.path}
                      value={m.parentId ?? ""}
                      onChange={(e) => edit(m.id, { parentId: e.target.value || null })}
                    >
                      <option value="">Top level</option>
                      {rows
                        .filter((p) => !p.path)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label="Order"
                      type="number"
                      min="0"
                      max="10000"
                      value={m.order}
                      onChange={(e) => edit(m.id, { order: Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label="Visible"
                      type="checkbox"
                      checked={m.enabled}
                      onChange={(e) => edit(m.id, { enabled: e.target.checked })}
                    />
                  </td>
                  <td>
                    <select
                      aria-label="Additional capabilities"
                      multiple
                      value={m.capabilities}
                      onChange={(e) =>
                        edit(m.id, {
                          capabilities: Array.from(e.target.selectedOptions, (o) => o.value),
                        })
                      }
                    >
                      {(access.access?.capabilities ?? []).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </fieldset>
    </section>
  );
}
