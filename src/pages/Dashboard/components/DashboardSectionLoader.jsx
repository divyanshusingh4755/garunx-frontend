import styles from "../dashboard.module.css";

export default function DashboardSectionLoader() {
  return (
    <div
      className={styles.dashboardSectionLoader}
      role="status"
      aria-label="Loading dashboard section"
    >
      <div className={styles.dashboardSkeletonTitle} />

      <div className={styles.dashboardSkeletonGrid}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={styles.dashboardSkeletonCard} />
        ))}
      </div>

      <div className={styles.dashboardSkeletonChart} />
    </div>
  );
}
