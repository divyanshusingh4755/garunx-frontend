import React, { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../hooks/usePermission";
import { fetchPolicies, reviewPolicy, publishPolicy } from "../../services/policyServices";
import { getPublicPolicy } from "../../services/publicPolicyServices";
import {
  POLICY_STATES,
  policyId,
  editable,
  reviewable,
  publishable,
  getPolicyGroup,
  publishedMatches,
  isConflict,
} from "./policyLifecycle.mjs";
import PolicyContent from "../PublicPolicy/PolicyContent";
import { PUBLIC_POLICIES } from "../PublicPolicy/policyConfig";
import PolicyForm from "./PolicyForm";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import styles from "./policy.module.css";

const label = (t) => PUBLIC_POLICIES.find((p) => p.type === t)?.label || t;
const date = (v) => (v ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—");
const actorName = (ref, name) =>
  name || ref?.fullName || (ref ? "Name unavailable" : "Not recorded");
const Badge = ({ state }) => (
  <span className={styles.lifecycleBadge} data-state={state}>
    {state || "UNKNOWN"}
  </span>
);

function PublicVerification({ policy }) {
  const [checked, setChecked] = useState(null),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function verify() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setChecked(null);
    try {
      const live = await getPublicPolicy(policy.type, undefined, policy.userType);
      setChecked({
        ok: publishedMatches(policy, live),
        text: publishedMatches(policy, live)
          ? "Verified: public API returns this exact published version."
          : `Public API returned a different document (version ${live.version ?? "unknown"}). Refresh the admin list and investigate.`,
      });
    } catch (e) {
      setChecked({
        ok: false,
        text:
          e.response?.status === 404
            ? "No published policy was returned by the public API (404)."
            : "Unable to verify the public policy. Try again.",
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const href = PUBLIC_POLICIES.find((p) => p.type === policy.type)?.href;
  return (
    <div className={styles.verify}>
      <h3>Public policy verification</h3>
      <p>Check the live, unauthenticated endpoint for this audience.</p>
      <div className={styles.filters}>
        <button className={common.secondaryBtn} disabled={busy} onClick={verify}>
          {busy ? "Checking…" : "Verify published policy"}
        </button>
        {policy.userType === "User" && href && (
          <a className={common.secondaryBtn} href={href} target="_blank" rel="noopener noreferrer">
            Open public page ↗
          </a>
        )}
      </div>
      {checked && (
        <p role="status" className={checked.ok ? styles.success : styles.problem}>
          {checked.text}
        </p>
      )}
    </div>
  );
}
export default function ManagePolicy() {
  const { canAccess } = usePermission(),
    qc = useQueryClient();
  const [type, setType] = useState(""),
    [audience, setAudience] = useState(""),
    [state, setState] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [sort, setSort] = useState({ key: "version", direction: "desc" });
  const [visible, setVisible] = useState([
    "title",
    "type",
    "userType",
    "version",
    "lifecycleStatus",
    "updatedAt",
  ]);
  const [selected, setSelected] = useState(null),
    [form, setForm] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [stale, setStale] = useState(false);
  const lock = useRef(false);
  const q = useQuery({
    queryKey: ["policies", type, audience],
    queryFn: () =>
      getPolicyGroup(fetchPolicies, {
        ...(type ? { type } : {}),
        ...(audience ? { userType: audience } : {}),
      }),
    retry: false,
    refetchOnMount: "always",
  });
  const filtered = useMemo(
    () =>
      (q.data || [])
        .filter(
          (p) =>
            (!state || p.lifecycleStatus === state) &&
            (!search ||
              [p.title, p.type, p.userType, label(p.type)]
                .join(" ")
                .toLowerCase()
                .includes(search.toLowerCase().trim())),
        )
        .sort(
          (a, b) =>
            String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), undefined, {
              numeric: true,
            }) * (sort.direction === "asc" ? 1 : -1),
        ),
    [q.data, state, search, sort],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 17)),
    current = Math.min(page, pages),
    rows = filtered.slice((current - 1) * 17, current * 17);
  const selection = useListingSelection(
    rows,
    JSON.stringify([type, audience, state, search, current, sort]),
    q.isLoading || q.isFetching || q.isError,
  );
  const refresh = () => qc.invalidateQueries({ queryKey: ["policies"] });
  function open(p) {
    setSelected(p);
    setForm(null);
    setError("");
    setStale(false);
  }
  function back() {
    setSelected(null);
    setForm(null);
    setError("");
    setStale(false);
  }
  async function act(action) {
    if (
      lock.current ||
      stale ||
      !canAccess("policy.status") ||
      !(action === "review" ? reviewable(selected) : publishable(selected))
    )
      return;
    if (
      !window.confirm(
        action === "review"
          ? "Mark this exact version reviewed?"
          : "Publish this reviewed version? The previous published version for this audience will be archived.",
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await (action === "review" ? reviewPolicy(selected) : publishPolicy(selected));
      if (result?.success !== true || !result.data?.lifecycleStatus)
        throw new Error(
          "Server did not confirm the operation. Reopen the latest version before retrying.",
        );
      setSelected(result.data);
      await refresh();
    } catch (e) {
      setError(
        isConflict(e)
          ? "Version conflict. Return to the list and reopen the latest version."
          : e.response?.data?.message || e.message,
      );
      setStale(true);
      await refresh();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const onSaved = async (p) => {
    setForm(null);
    if (p?.lifecycleStatus) open(p);
    else back();
    await refresh();
  };
  const filter = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };
  const columnOptions = [
    { header: "ID", key: "recordId", render: (p) => policyId(p) },
    { header: "Created (IST)", key: "createdAt", sortable: true, render: (p) => date(p.createdAt) },
    {
      header: "Policy",
      key: "title",
      sortable: true,
      render: (p) => (
        <button className={styles.titleLink} onClick={() => open(p)}>
          {p.title}
        </button>
      ),
    },
    { header: "Type", key: "type", sortable: true, render: (p) => label(p.type) },
    { header: "Audience", key: "userType", sortable: true },
    { header: "Version", key: "version", sortable: true, render: (p) => `v${p.version ?? "—"}` },
    {
      header: "Status",
      key: "lifecycleStatus",
      sortable: true,
      render: (p) => <Badge state={p.lifecycleStatus} />,
    },
    { header: "Updated (IST)", key: "updatedAt", sortable: true, render: (p) => date(p.updatedAt) },
    {
      header: "Action",
      key: "_id",
      render: (p) => (
        <button className={common.secondaryBtn} onClick={() => open(p)}>
          View
        </button>
      ),
    },
  ];
  const columns = [
    selection.column,
    ...columnOptions.filter(
      (c) =>
        c.key === "_id" ||
        ["title", "version", "lifecycleStatus"].includes(c.key) ||
        visible.includes(c.key),
    ),
  ];
  if (form)
    return (
      <div className={common.pageContainer}>
        <div className={common.card}>
          <h1 className={common.title}>
            {form === "create" ? "Create policy draft" : "Edit policy draft"}
          </h1>
          <PolicyForm
            editData={form === "edit" ? selected : null}
            defaults={{ type, userType: audience }}
            onClose={() => setForm(null)}
            onSuccess={onSaved}
            onConflict={() => {
              setStale(true);
              refresh();
            }}
          />
        </div>
      </div>
    );
  if (selected)
    return (
      <div className={common.pageContainer}>
        <div className={common.card}>
          <div className={styles.detailHead}>
            <button className={common.secondaryBtn} onClick={back} disabled={busy}>
              ← Back to policies
            </button>
            <Badge state={selected.lifecycleStatus} />
          </div>
          <h1 className={common.title}>{selected.title}</h1>
          <p className={styles.meta}>
            {label(selected.type)} · {selected.userType} · Version {selected.version ?? "—"} ·
            Revision {selected.revision ?? "—"}
          </p>
          <div className={styles.filters}>
            {canAccess("policy.update") && editable(selected) && (
              <button
                className={common.secondaryBtn}
                disabled={busy || stale}
                onClick={() => setForm("edit")}
              >
                Edit draft
              </button>
            )}
            {canAccess("policy.status") && reviewable(selected) && (
              <button
                className={common.primaryBtn}
                disabled={busy || stale}
                onClick={() => act("review")}
              >
                Mark reviewed
              </button>
            )}
            {canAccess("policy.status") && publishable(selected) && (
              <button
                className={common.primaryBtn}
                disabled={busy || stale}
                onClick={() => act("publish")}
              >
                Publish version
              </button>
            )}
            <button
              className={common.secondaryBtn}
              disabled={busy}
              onClick={() => {
                setType(selected.type);
                setAudience(selected.userType);
                setState("");
                setSearch("");
                setPage(1);
                back();
              }}
            >
              Version history
            </button>
          </div>
          {busy && <p role="status">Updating policy…</p>}
          {error && (
            <p role="alert" className={styles.problem}>
              {error}
            </p>
          )}
          {stale && !error && (
            <p className={styles.problem}>Version changed. Reopen it from the list.</p>
          )}
          {["PUBLISHED", "ARCHIVED"].includes(selected.lifecycleStatus) && (
            <p className={styles.notice}>
              This version is immutable. Create a new draft to change published content.
            </p>
          )}
          <dl className={styles.audit}>
            {[
              ["Created", date(selected.createdAt)],
              ["Updated", date(selected.updatedAt)],
              ["Reviewed", date(selected.reviewedAt)],
              ["Reviewed by", actorName(selected.reviewedBy, selected.reviewedByName)],
              ["Published", date(selected.publishedAt)],
              ["Published by", actorName(selected.publishedBy, selected.publishedByName)],
              ["Archived", date(selected.archivedAt)],
              ["Record ID", policyId(selected)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{String(v)}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.preview}>
            <h3>Content preview</h3>
            <PolicyContent content={selected.content || ""} />
          </div>
          {selected.lifecycleStatus === "PUBLISHED" && (
            <PublicVerification key={policyId(selected) + selected.revision} policy={selected} />
          )}
        </div>
      </div>
    );
  return (
    <div className={`${common.pageContainer} ${listing.page}`}>
      <div className={common.header}>
        <div>
          <h1 className={common.title}>Policy management</h1>
          <p className={styles.meta}>
            Create drafts, review changes and publish versioned legal policies for each audience.
          </p>
        </div>
        <div className={common.actions}>
          <details className={styles.columns}>
            <summary>Columns</summary>
            {columnOptions
              .filter((c) => !["title", "version", "lifecycleStatus", "_id"].includes(c.key))
              .map((c) => (
                <label key={c.key}>
                  <input
                    type="checkbox"
                    checked={visible.includes(c.key)}
                    onChange={() =>
                      setVisible((v) =>
                        v.includes(c.key) ? v.filter((k) => k !== c.key) : [...v, c.key],
                      )
                    }
                  />
                  {c.header}
                </label>
              ))}
          </details>
          {canAccess("policy.export") && (
            <button
              className={common.secondaryBtn}
              disabled={selection.disabled}
              onClick={() => selection.runExport("/policy/export", "policyIds", "Policies_Report")}
            >
              {selection.label}
            </button>
          )}
          {canAccess("policy.create") && (
            <button className={common.primaryBtn} onClick={() => setForm("create")}>
              + New draft
            </button>
          )}
        </div>
      </div>
      <section className={common.card}>
        <p className={styles.notice}>
          Draft → Reviewed → Published → Archived. Publishing a new version automatically archives
          the former published version.
        </p>
        <div className={styles.filters}>
          <label>
            Type
            <select value={type} onChange={filter(setType)}>
              <option value="">All types</option>
              {PUBLIC_POLICIES.map((p) => (
                <option key={p.type} value={p.type}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Audience
            <select value={audience} onChange={filter(setAudience)}>
              <option value="">All audiences</option>
              <option>User</option>
              <option>Coordinator</option>
            </select>
          </label>
          <label>
            Status
            <select value={state} onChange={filter(setState)}>
              <option value="">All statuses</option>
              {POLICY_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Search
            <input placeholder="Search policies" value={search} onChange={filter(setSearch)} />
          </label>
          <button
            className={common.secondaryBtn}
            disabled={q.isFetching}
            onClick={() => q.refetch()}
          >
            Refresh
          </button>
        </div>
        {q.isLoading ? (
          <p>Loading policies…</p>
        ) : q.isError ? (
          <p role="alert" className={styles.problem}>
            Unable to load policies. <button onClick={() => q.refetch()}>Retry</button>
          </p>
        ) : (
          <>
            <div className={listing.tableScroll}>
              <Table
                columns={columns}
                data={rows}
                sortConfig={sort}
                onSort={(key) => {
                  setPage(1);
                  setSort((prev) => ({
                    key,
                    direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
                  }));
                }}
              />
            </div>
            <Pagination
              currentPage={current}
              totalPages={pages}
              totalItems={filtered.length}
              onPageChange={setPage}
              itemName="policies"
            />
          </>
        )}
      </section>
    </div>
  );
}
