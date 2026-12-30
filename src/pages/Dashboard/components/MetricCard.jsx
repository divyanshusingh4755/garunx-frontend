import styles from "../dashboard.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN");

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function MetricCard({
  label,
  value,
  subtitle,
  icon: Icon,
  variant = "iconUsers",
  currency = false,
  suffix = "",
  isLoading = false,
  isError = false,
  isStale = false,
}) {
  const validValue = typeof value === "number" && Number.isFinite(value);

  const formattedValue = isLoading
    ? "..."
    : validValue
      ? currency
        ? currencyFormatter.format(value)
        : `${numberFormatter.format(value)}${suffix}`
      : "—";

  const statusLabel = isLoading
    ? "Loading"
    : isError
      ? validValue
        ? "Stale"
        : "Unavailable"
      : isStale
        ? "Stale"
        : validValue
          ? "Live"
          : "N/A";

  return (
    <div className={styles.statCard}>
      <div className={styles.statCardHeader}>
        <span className={styles.statLabel}>{label}</span>

        <div className={`${styles.iconWrapper} ` + `${styles[variant] || ""}`}>
          {Icon && <Icon size={20} strokeWidth={2.2} aria-hidden="true" />}
        </div>
      </div>

      <div className={styles.statCardBody}>
        <span className={styles.statValue}>{formattedValue}</span>

        {statusLabel !== "Live" && (
          <span className={styles.badgeUnavailable}>
            {statusLabel === "N/A" ? "Unavailable" : statusLabel}
          </span>
        )}
      </div>

      <p className={styles.statSubtitle}>{subtitle}</p>
    </div>
  );
}
