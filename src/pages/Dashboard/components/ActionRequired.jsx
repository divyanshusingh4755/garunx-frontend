import { createElement, useState } from "react";
import { ArrowRight, CheckCircle2, AlertCircle, ClipboardList } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { usePermission } from "../../../hooks/usePermission";
import { DASHBOARD_ACTIONS } from "../dashboardActions";
import { isFeaturePathEnabled } from "../../../config/featureFlags";
import shell from "../dashboardShell.module.css";

const priority = { critical: 0, warning: 1, info: 2 };
const format = new Intl.NumberFormat("en-IN");

export default function ActionRequired({ query }) {
  const navigate = useNavigate();
  const { isReady, canAccess } = usePermission();
  const [showCleared, setShowCleared] = useState(false);
  const actions = isReady
    ? DASHBOARD_ACTIONS.filter(
        (action) =>
          isFeaturePathEnabled(action.path) &&
          action.permissions.every((permission) => canAccess(permission)),
      )
    : [];
  if (!actions.length) return null;
  const results = new Map((query.data?.data ?? []).map((item) => [item.key, item]));
  const loading = query.isPending && !query.isError;
  const rows = actions
    .map((action) => {
      const result = results.get(action.key);
      const count =
        result?.status === "success" && Number.isSafeInteger(result.count) && result.count >= 0
          ? result.count
          : null;
      return { ...action, count };
    })
    .sort((a, b) => priority[a.priority] - priority[b.priority]);
  const outstanding = rows.filter((row) => row.count > 0);
  const unknown = rows.filter((row) => row.count === null);
  const cleared = rows.filter((row) => row.count === 0);
  const visible = [...outstanding, ...unknown, ...(showCleared ? cleared : [])];
  return (
    <section className={shell.attention} aria-label="Action required">
      <div className={shell.sectionHeader}>
        <div className={shell.attentionTitle}>
          <span className={shell.attentionIcon}>
            <ClipboardList size={21} />
          </span>
          <div>
            <h2>Needs attention</h2>
            <p>
              Review pending tasks and jump directly to management. Booking categories may overlap.
            </p>
          </div>
        </div>
        {!loading && (
          <span
            className={shell.taskBadge}
            data-clear={!outstanding.length && !unknown.length && !query.isError}
          >
            {query.isError || unknown.length
              ? "Partial data"
              : outstanding.length
                ? `${outstanding.length} categories pending`
                : "All clear"}
          </span>
        )}
      </div>
      {query.isError && (
        <p className={shell.inlineNotice}>
          <AlertCircle size={16} />{" "}
          {query.data ? "Last available counts are shown." : "Action counts could not be loaded."}
        </p>
      )}
      {!loading && !query.isError && unknown.length > 0 && (
        <p className={shell.inlineNotice}>
          <AlertCircle size={16} /> Some counts are unavailable.
        </p>
      )}
      {!loading && !visible.length && !query.isError && (
        <div className={shell.allClear}>
          <CheckCircle2 size={22} />
          <div>
            <strong>You're all caught up.</strong>
            <p>No pending items across your accessible tasks.</p>
          </div>
        </div>
      )}
      {visible.length > 0 && (
        <div className={shell.taskList}>
          {visible.map(({ key, label, description, icon, count, priority, path }) => (
            <button
              type="button"
              key={key}
              className={shell.taskRow}
              onClick={() => navigate(path)}
            >
              <span
                className={shell.taskIcon}
                data-tone={count === 0 ? "clear" : count === null ? "neutral" : priority}
              >
                {createElement(icon, { size: 19 })}
              </span>
              <span className={shell.taskText}>
                <strong>{label}</strong>
                <small>{description}</small>
              </span>
              <span
                className={shell.taskCount}
                data-tone={count === 0 ? "clear" : count === null ? "neutral" : priority}
              >
                {loading ? "…" : count === null ? "Unavailable" : format.format(count)}
              </span>
              <ArrowRight size={17} className={shell.taskArrow} />
            </button>
          ))}
        </div>
      )}
      {cleared.length > 0 && (
        <button
          type="button"
          className={shell.showCleared}
          aria-expanded={showCleared}
          onClick={() => setShowCleared((value) => !value)}
        >
          {showCleared ? "Hide cleared tasks" : `Show ${cleared.length} cleared tasks`}
        </button>
      )}
    </section>
  );
}
