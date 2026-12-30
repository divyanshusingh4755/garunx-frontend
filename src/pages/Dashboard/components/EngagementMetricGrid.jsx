import styles from "../dashboard.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatValue(metric) {
  const value = metric.value;

  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  if (metric.currency) {
    return currencyFormatter.format(value);
  }

  return numberFormatter.format(value) + (metric.suffix ?? "");
}

export default function EngagementMetricGrid({ metrics }) {
  return (
    <div className={styles.engagementMetricGrid}>
      {metrics.map((metric) => (
        <div key={metric.label} className={styles.engagementMetric}>
          <span className={styles.engagementMetricLabel}>{metric.label}</span>

          <strong className={styles.engagementMetricValue}>{formatValue(metric)}</strong>

          {metric.description && (
            <span className={styles.engagementMetricDescription}>{metric.description}</span>
          )}
        </div>
      ))}
    </div>
  );
}
