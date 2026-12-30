import styles from "../dashboard.module.css";

export default function EngagementPanel({
  title,
  subtitle,
  icon: Icon,
  section,
  isLoading,
  children,
}) {
  if (section?.status === "forbidden") {
    return null;
  }

  const data = section?.status === "success" ? section.data : null;

  return (
    <section className={styles.engagementPanel}>
      <div className={styles.engagementPanelHeader}>
        {Icon && (
          <div className={styles.engagementPanelIcon}>
            <Icon size={22} />
          </div>
        )}

        <div>
          <h3 className={styles.panelTitle}>{title}</h3>

          <p className={styles.panelSubtitle}>{subtitle}</p>
        </div>
      </div>

      {isLoading ? (
        <p className={styles.panelMessage} role="status">
          Loading analytics...
        </p>
      ) : !data ? (
        <p className={styles.panelMessage} role="alert">
          Analytics unavailable. Use Refresh to try again.
        </p>
      ) : (
        children(data)
      )}
    </section>
  );
}
