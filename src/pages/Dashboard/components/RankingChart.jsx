import React from "react";
import { BarChart3 } from "lucide-react";

import styles from "../dashboard.module.css";

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

const RankingChart = ({
  title,
  subtitle,
  section,
  color = "#2563eb",
  unit = "bookings",
  limit = 10,
  isLoading = false,
  emptyMessage = "No records available.",
}) => {
  if (section?.status === "forbidden") {
    return null;
  }

  const hasError = section?.status === "error";

  const hasValidData = section?.status === "success" && Array.isArray(section.data);

  const records = hasValidData
    ? section.data
        .filter(
          (item) =>
            item &&
            typeof item.count === "number" &&
            Number.isFinite(item.count) &&
            item.count >= 0,
        )
        .slice(0, limit)
    : [];

  const maxCount = Math.max(1, ...records.map((item) => item.count));

  const totalCount = records.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className={styles.rankingChart}>
      {/* Chart header */}

      <div className={styles.rankingChartHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>{title}</h3>

          {subtitle && <p className={styles.panelSubtitle}>{subtitle}</p>}
        </div>

        <div className={styles.rankingChartIcon} style={{ color }}>
          <BarChart3 size={20} />
        </div>
      </div>

      {/* Loading state */}

      {isLoading ? (
        <div className={styles.rankingChartSkeleton} role="status" aria-label="Loading analytics">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={styles.rankingSkeletonItem}>
              <div className={styles.rankingSkeletonLabel} />

              <div
                className={styles.rankingSkeletonBar}
                style={{
                  width: `${90 - index * 15}%`,
                }}
              />
            </div>
          ))}
        </div>
      ) : hasError || !hasValidData ? (
        /* Error state */

        <p className={styles.panelMessage} role="alert">
          Unable to load analytics. Please refresh the dashboard.
        </p>
      ) : records.length === 0 ? (
        /* Empty state */

        <p className={styles.panelMessage}>{emptyMessage}</p>
      ) : (
        <>
          {/* Ranking records */}

          <div className={styles.rankingChartList}>
            {records.map((item, index) => {
              const name = item.name || "Unknown";

              const percentage = (item.count / maxCount) * 100;

              return (
                <div key={`${item.id ?? name}-${index}`} className={styles.rankingChartItem}>
                  <div className={styles.rankingChartItemHeader}>
                    <span className={styles.rankingChartPosition}>{index + 1}</span>

                    <span className={styles.rankingChartName} title={name}>
                      {name}
                    </span>

                    <strong className={styles.rankingChartValue}>
                      {numberFormatter.format(item.count)}
                    </strong>
                  </div>

                  <div
                    className={styles.rankingChartTrack}
                    role="img"
                    aria-label={`${name}: ${item.count} ${unit}`}
                  >
                    <div
                      className={styles.rankingChartFill}
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chart footer */}

          <div className={styles.rankingChartFooter}>
            <span>
              Showing {records.length} {records.length === 1 ? "record" : "records"}
            </span>

            <span>
              {numberFormatter.format(totalCount)} {unit} shown
            </span>
          </div>
        </>
      )}
    </section>
  );
};

export default RankingChart;
