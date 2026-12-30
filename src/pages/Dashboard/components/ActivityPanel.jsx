import { ArrowRight, Inbox, ChevronRight } from "lucide-react";

import { useNavigate } from "react-router-dom";

import styles from "../dashboard.module.css";

export default function ActivityPanel({
  title,
  subtitle,
  icon: Icon,
  section,
  isLoading = false,
  isStale = false,
  viewAllPath,
  renderItem,
  getItemKey,
  getItemPath,
}) {
  const navigate = useNavigate();

  if (section?.status === "forbidden") {
    return null;
  }

  const items = section?.status === "success" ? section.data : [];

  const unavailable = !isLoading && (!section || section.status === "error");

  return (
    <section className={styles.activityPanel}>
      <div className={styles.activityPanelHeader}>
        <div className={styles.activityPanelHeading}>
          {Icon && (
            <div className={styles.activityPanelIcon}>
              <Icon size={19} />
            </div>
          )}

          <div>
            <h3 className={styles.panelTitle}>{title}</h3>

            <p className={styles.panelSubtitle}>{subtitle}</p>
          </div>
        </div>

        {viewAllPath && (
          <button
            type="button"
            className={styles.activityViewAll}
            onClick={() => navigate(viewAllPath)}
          >
            View all
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {isStale && section?.status === "success" && (
        <p className={styles.activityNotice}>Showing last available records.</p>
      )}

      {isLoading ? (
        <div className={styles.activitySkeletonList} role="status" aria-label={`Loading ${title}`}>
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className={styles.activitySkeleton} />
          ))}
        </div>
      ) : unavailable ? (
        <div className={styles.activityEmpty} role="alert">
          <p>Unable to load records.</p>

          <span>Use the dashboard Refresh button to try again.</span>
        </div>
      ) : items.length === 0 ? (
        <div className={styles.activityEmpty}>
          <Inbox size={30} />

          <p>No recent records</p>

          <span>New records will appear here.</span>
        </div>
      ) : (
        <div className={styles.activityList}>
          {items.map((item, index) => {
            const key = getItemKey ? getItemKey(item) : (item._id ?? index);

            const path = getItemPath?.(item);

            if (!path) {
              return (
                <div key={key} className={styles.activityItem}>
                  {renderItem(item)}
                </div>
              );
            }

            return (
              <button
                key={key}
                type="button"
                className={styles.activityItemButton}
                onClick={() => navigate(path)}
              >
                {renderItem(item)}

                <ChevronRight size={15} className={styles.activityChevron} />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
