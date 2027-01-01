import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import { fetchNotificationTemplateAudit, seedMissingNotificationTemplates } from "../../services/notificationServices";
import common from "../../styles/manageLayout.module.css";
import styles from "./notificationList.module.css";

const issues = {
  MISSING: "Missing template",
  INACTIVE: "Inactive template",
  POLICY_MISMATCH: "Incorrect type, category or preference mode",
  UNKNOWN_VARIABLE: "Unknown placeholder",
  MISSING_FIELD: "Missing required field",
};
export default function NotificationTemplateAudit({ canManage, onEditCode }) {
  const { sessionKey } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState("");
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["notificationTemplateAudit", sessionKey],
    queryFn: fetchNotificationTemplateAudit,
    enabled: canManage && expanded,
    retry: false,
  });
  const seed = useMutation({
    mutationFn: seedMissingNotificationTemplates,
    onSuccess: async data => {
      client.setQueryData(["notificationTemplateAudit", sessionKey], data);
      const missing = data.issues.filter(i => i.issue === "MISSING").length;
      if (missing) toast.error(`${missing} templates still missing. Review the audit and retry.`);
      else toast.success("Missing templates added. Existing templates were not overwritten.");
      await client.invalidateQueries({ queryKey: ["notificationTemplates"] });
      await client.invalidateQueries({ queryKey: ["notificationTemplateAudit"] });
    },
    onError: error => {
      toast.error(error.response?.data?.message || "Unable to seed missing templates.");
      // An interrupted upsert loop may have inserted some templates.
      client.invalidateQueries({ queryKey: ["notificationTemplates"] });
      client.invalidateQueries({ queryKey: ["notificationTemplateAudit"] });
    },
  });
  if (!canManage) return null;
  const data = query.data;
  const rows = data?.issues || [];
  const missing = rows.filter(i => i.issue === "MISSING").length;
  const visible = rows.filter(i => !filter || i.issue === filter);
  const errorText = query.error?.response?.status === 404
    ? "Template audit is not available on the connected backend. Deploy the latest backend and retry."
    : query.error?.response?.data?.message || query.error?.message || "Unable to load template audit.";
  return (
    <section className={styles.auditCard} aria-label="Template audit">
      <button type="button" className={styles.auditToggle} aria-expanded={expanded}
        aria-controls="template-audit-panel" onClick={() => setExpanded(v => !v)}>
        <ShieldCheck size={20} />
        <span><strong>Template audit</strong><small>Check required notification templates and configuration.</small></span>
        {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {expanded && <div id="template-audit-panel" className={styles.auditBody}>
        {query.isLoading ? <p role="status">Checking templates…</p> : query.isError ? <div role="alert" className={styles.auditError}>
          {errorText} <button type="button" className={common.secondaryBtn} onClick={() => query.refetch()}>Retry</button>
        </div> : data && <>
          <div className={styles.auditSummary}>
            {[[data.expected,"Expected"],[data.configured,"Configured"],[missing,"Missing"],[rows.length,"Issues"]].map(([n,label]) =>
              <div key={label}><strong>{n}</strong><span>{label}</span></div>)}
          </div>
          <div className={styles.auditToolbar}>
            <select className="gx-select" aria-label="Filter audit issues" value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="">All issues</option>
              {Object.entries(issues).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button type="button" className={common.secondaryBtn} disabled={seed.isPending || query.isFetching} onClick={() => query.refetch()}><RefreshCw size={14} /> Refresh</button>
            <button type="button" className={common.primaryBtn} disabled={!missing || seed.isPending || query.isFetching}
              onClick={() => {
                if (window.confirm(`Add ${missing} missing catalogue templates? Existing and inactive templates will not be changed.`)) seed.mutate();
              }}>{seed.isPending ? "Adding templates…" : "Add missing templates"}</button>
          </div>
          {seed.isError && <p role="alert" className={styles.auditError}>The seed request did not complete successfully. Refresh the audit before retrying.</p>}
          {!rows.length ? <p role="status" className={styles.auditSuccess}>All required catalogue templates are configured correctly.</p> : !visible.length ?
            <p>No issues match this filter.</p> : <div className={styles.auditIssues}>
              {visible.map((item, i) => <div className={styles.auditIssue} key={`${item.code}-${item.issue}-${item.field || i}`}>
                <div><strong>{item.code}</strong><small>{issues[item.issue] || item.issue}{item.field ? `: ${item.field}` : ""}{item.variables?.length ? `: ${item.variables.join(", ")}` : ""}</small></div>
                {item.issue !== "MISSING" && <button type="button" className={common.secondaryBtn} onClick={() => onEditCode(item.code)}>Edit</button>}
              </div>)}
            </div>}
        </>}
      </div>}
    </section>
  );
}
