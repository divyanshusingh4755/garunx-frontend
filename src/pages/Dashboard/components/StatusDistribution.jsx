import styles from "../dashboard.module.css";

const STATUS_COLORS = {
  PENDING_PAYMENT: "#F59E0B",
  CONFIRMED: "#6366F1",
  ASSIGNMENT_PENDING: "#D97706",
  ASSIGNED: "#0891B2",
  IN_PROGRESS: "#2563EB",
  COMPLETED: "#16A34A",
  CANCELLED: "#EF4444",
  EXPIRED: "#64748B",

  PENDING: "#F59E0B",
  PROCESSING: "#2563EB",
  PAID: "#16A34A",
  FAILED: "#EF4444",
  PARTIAL_REFUND: "#A855F7",
  REFUNDED: "#7C3AED",

  APPROVED: "#16A34A",
  REJECTED: "#EF4444",

  AVAILABLE: "#16A34A",
  OFF_DUTY: "#64748B",
  ON_LEAVE: "#F59E0B",
  SUSPENDED: "#DC2626",

  ACCEPTED: "#16A34A",
  SUPERSEDED: "#A855F7",

  ALIVE: "#16A34A",
  DECEASED: "#64748B",

  UNKNOWN: "#94A3B8",
};

function formatStatus(status) {
  return String(status)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function StatusDistribution({
  title,
  subtitle,
  items = [],
  entityLabel = "Bookings",
  emptyMessage = "No bookings in this period.",
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  let offset = 0;

  const segments = items
    .filter((item) => item.count > 0)
    .map((item) => {
      const start = offset;

      const percentage = (item.count / total) * 100;

      offset += percentage;

      const color = STATUS_COLORS[item.status] || STATUS_COLORS.UNKNOWN;

      return `${color} ${start}% ` + `${Math.min(offset, 100)}%`;
    });

  const background = total > 0 ? `conic-gradient(${segments.join(", ")})` : "#E5E7EB";

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelTitleWrapper}>
        <h3 className={styles.panelTitle}>{title}</h3>

        <p className={styles.panelSubtitle}>{subtitle}</p>
      </div>

      <div className={styles.donutChart} style={{ background }} aria-hidden="true">
        <div className={styles.donutCenter}>
          <strong>{total.toLocaleString("en-IN")}</strong>

          <span>{entityLabel}</span>
        </div>
      </div>

      {total === 0 && <p className={styles.panelMessage}>{emptyMessage}</p>}

      <div className={styles.distributionLegend}>
        {items.map((item) => {
          const percentage = total > 0 ? ((item.count / total) * 100).toFixed(1) : "0.0";

          return (
            <div key={item.status} className={styles.legendRow}>
              <span
                className={styles.legendDot}
                style={{
                  backgroundColor: STATUS_COLORS[item.status] || STATUS_COLORS.UNKNOWN,
                }}
                aria-hidden="true"
              />

              <span className={styles.legendLabel}>{formatStatus(item.status)}</span>

              <strong className={styles.legendCount}>{item.count.toLocaleString("en-IN")}</strong>

              <span className={styles.legendPercentage}>{percentage}%</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
