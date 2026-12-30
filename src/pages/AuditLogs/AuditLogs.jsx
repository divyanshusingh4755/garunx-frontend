import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Eye, Download, Filter } from "lucide-react";
import { toast } from "react-hot-toast";
import axios from "../../api/axiosInstance";
import { usePermission } from "../../hooks/usePermission";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import styles from "./audit.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const empty = {
  search: "",
  actorId: "",
  actorRole: "",
  resourceType: "",
  category: "",
  outcome: "",
  from: "",
  to: "",
};
const format = (v) => (v ? new Date(v).toLocaleString("en-GB") : "—");
const fetchData = async (url, config) => {
  const { data } = await axios.get(url, config);
  if (!data?.success) throw new Error("Unable to load audit data");
  return data;
};
export default function AuditLogs() {
  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setDraft((previous) => ({ ...previous, search: value }));
      setApplied((previous) => ({ ...previous, search: value }));
      setPage(1);
      setSelected([]);
    },
  });
  const access = usePermission();
  const [page, setPage] = useState(1),
    [draft, setDraft] = useState(empty),
    [applied, setApplied] = useState(empty),
    [show, setShow] = useState(false),
    [selected, setSelected] = useState([]),
    [exporting, setExporting] = useState(false);
  const q = useQuery({
    queryKey: ["audit-logs", access.access?.userId, page, applied],
    queryFn: ({ signal }) =>
      fetchData("/rbac/audit-logs", {
        signal,
        params: {
          page,
          limit: 17,
          ...Object.fromEntries(Object.entries(applied).filter(([, v]) => v)),
        },
      }),
    retry: false,
    staleTime: 0,
  });
  const rows = q.isError ? [] : (q.data?.data ?? []),
    ids = rows.map((r) => r._id),
    chosen = ids.filter((id) => selected.includes(id));
  const apply = (v) => {
    setApplied(v);
    setPage(1);
    setSelected([]);
  };
  const download = async () => {
    setExporting(true);
    try {
      const r = await axios.post(
        "/rbac/audit-logs/export",
        { ids: chosen.length ? chosen : ids },
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-logs.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Unable to export audit logs");
    } finally {
      setExporting(false);
    }
  };
  const columns = [
    {
      header: (
        <input
          type="checkbox"
          aria-label="Select page"
          checked={ids.length > 0 && chosen.length === ids.length}
          onChange={(e) => setSelected(e.target.checked ? ids : [])}
        />
      ),
      width: "40px",
      render: (r) => (
        <input
          type="checkbox"
          aria-label="Select audit record"
          checked={chosen.includes(r._id)}
          onChange={(e) =>
            setSelected((old) =>
              e.target.checked ? [...old, r._id] : old.filter((id) => id !== r._id),
            )
          }
        />
      ),
    },
    { header: "Date / Time", render: (r) => format(r.occurredAt), minWidth: "150px" },
    {
      header: "Actor",
      render: (r) => (
        <>
          <div>{r.actorRole}</div>
          <small>{r.actorId || "System"}</small>
        </>
      ),
    },
    { header: "Action", key: "action", minWidth: "220px" },
    { header: "Module", key: "resourceType" },
    { header: "Outcome", render: (r) => <span className={styles[r.outcome]}>{r.outcome}</span> },
    {
      header: "Actions",
      render: (r) => (
        <Link className={styles.link} aria-label="View audit record" to={`/audit-logs/${r._id}`}>
          <Eye size={16} />
        </Link>
      ),
    },
  ];
  return (
    <div className={`${common.pageContainer} ${listing.page}`}>
      <div className={common.header}>
        <h1 className={common.title}>Audit Logs</h1>
        <div className={common.actions}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search audit logs"
            className={listing.search}
          />
          <button className={common.secondaryBtn} onClick={() => setShow(!show)}>
            <Filter size={14} /> Filter
          </button>
          {access.canAccess("audit.export") && (
            <button
              className={common.secondaryBtn}
              disabled={q.isFetching || !ids.length || exporting}
              onClick={download}
            >
              <Download size={14} />{" "}
              {exporting ? "Exporting..." : chosen.length ? `Export (${chosen.length})` : "Export"}
            </button>
          )}
        </div>
      </div>
      {show && (
        <form
          className={styles.filters}
          onSubmit={(e) => {
            e.preventDefault();
            const search = quickSearch.trim();
            submitSearch(search);
            const nextFilters = { ...draft, search };
            setDraft(nextFilters);
            apply(nextFilters);
            setShow(false);
          }}
        >
          {[
            ["category", "Category", ["admin", "rbac", "finance", "security"]],
            ["actorRole", "Actor role", ["ADMIN", "USER", "COORDINATOR", "SYSTEM"]],
            ["outcome", "Outcome", ["SUCCESS", "DENIED", "FAILURE"]],
          ].map(([key, label, options]) => (
            <label key={key}>
              {label}
              <select
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              >
                <option value="">All</option>
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          {[
            ["actorId", "Actor ID", "text"],
            ["resourceType", "Module", "text"],
            ["from", "From (UTC)", "date"],
            ["to", "To (UTC)", "date"],
          ].map(([key, label, type]) => (
            <label key={key}>
              {label}
              <input
                type={type}
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <button
            className={common.secondaryBtn}
            type="button"
            onClick={() => {
              clearSearch();
              setDraft(empty);
              apply(empty);
            }}
          >
            Reset
          </button>
          <button className={common.secondaryBtn} type="submit">
            Apply
          </button>
        </form>
      )}
      <div className={`${styles.card} ${listing.card}`}>
        {q.isError ? (
          <div className={listing.errorState}>
            Unable to load audit logs. <button onClick={() => q.refetch()}>Retry</button>
          </div>
        ) : (
          <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
            <Table columns={columns} data={rows} loading={q.isFetching} />
          </div>
        )}
      </div>
      <div className={listing.paginationShell}>
        <Pagination
          currentPage={page}
          totalPages={Math.max(1, Math.ceil((q.data?.total || 0) / 17))}
          totalItems={q.data?.total || 0}
          itemName="audit records"
          onPageChange={(p) => {
            setPage(p);
            setSelected([]);
          }}
        />
      </div>
    </div>
  );
}
export function AuditDetail() {
  const { id } = useParams();
  const access = usePermission();
  const q = useQuery({
    queryKey: ["audit-detail", access.access?.userId, id],
    queryFn: ({ signal }) => fetchData(`/rbac/audit-logs/${encodeURIComponent(id)}`, { signal }),
    retry: false,
  });
  const r = q.data?.data;
  return (
    <div className={`${common.pageContainer} ${listing.page}`}>
      <Link className={styles.link} to="/audit-logs">
        ← Audit Logs
      </Link>
      <h1 className={common.title}>Audit Log Details</h1>
      {q.isError ? (
        <p>
          Unable to load audit record. <button onClick={() => q.refetch()}>Retry</button>
        </p>
      ) : !r ? (
        <p>Loading...</p>
      ) : (
        <dl className={styles.detail}>
          {[
            ["Audit ID", r._id],
            ["Date / Time", format(r.occurredAt)],
            ["Actor role", r.actorRole],
            ["Actor ID", r.actorId],
            ["Action", r.action],
            ["Module", r.resourceType],
            ["Resource ID", r.resourceId],
            ["Outcome", r.outcome],
            ["Request ID", r.requestId],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v || "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
