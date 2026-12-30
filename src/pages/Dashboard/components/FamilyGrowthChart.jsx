import styles from "../dashboard.module.css";

const formatter = new Intl.NumberFormat("en-IN");

function formatMonth(month) {
  const date = new Date(`${month}-01T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return month;
  }

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

export default function FamilyGrowthChart({ title, subtitle, items = [], color = "#2563eb" }) {
  const maximum = Math.max(1, ...items.map((item) => item.count));

  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>{title}</h3>

          <p className={styles.panelSubtitle}>{subtitle}</p>
        </div>
      </div>

      <div className={styles.familyGrowthTotal}>
        <strong>{formatter.format(total)}</strong>

        <span>Last six calendar months</span>
      </div>

      <div className={styles.familyGrowthChart} aria-label={title}>
        {items.map((item) => (
          <div
            key={item.month}
            className={styles.familyGrowthColumn}
            aria-label={`${formatMonth(item.month)}: ` + `${item.count}`}
          >
            <span className={styles.familyGrowthValue}>{formatter.format(item.count)}</span>

            <div className={styles.familyGrowthTrack}>
              <div
                className={styles.familyGrowthBar}
                style={{
                  height: `${(item.count / maximum) * 100}%`,

                  backgroundColor: color,
                }}
              />
            </div>

            <span className={styles.familyGrowthMonth}>{formatMonth(item.month)}</span>
          </div>
        ))}
      </div>

      {total === 0 && <p className={styles.panelMessage}>No records created in this period.</p>}
    </section>
  );
}
