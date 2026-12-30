import { useState } from "react";
import { usePermission } from "../../../hooks/usePermission";

import ReviewAnalytics from "./ReviewAnalytics";

import QueryAnalytics from "./QueryAnalytics";

import ReferralAnalytics from "./ReferralAnalytics";

import CouponAnalytics from "./CouponAnalytics";

import styles from "../dashboard.module.css";
import shell from "../dashboardShell.module.css";

export default function EngagementAnalytics({ query }) {
  const { isReady, canAccess } = usePermission();

  const data = query.data;

  const isLoading = query.isPending && !query.isError;

  const allowed = (capability, section) =>
    isReady && canAccess(capability) && data?.[section]?.status !== "forbidden";

  const canReadReviews = allowed("review.read_all", "reviews");

  const canReadQueries = allowed("user_query.read", "queries");

  const canReadReferrals = allowed("referral_reward.read", "referrals");

  const canReadCoupons = allowed("coupon.read", "coupons");

  const canReadCouponPerformance =
    canReadCoupons && canAccess("booking.read") && data?.couponPerformance?.status !== "forbidden";

  const [selected, setSelected] = useState("reviews");
  const tabs = [
    { key: "reviews", label: "Reviews", allowed: canReadReviews },
    { key: "queries", label: "Support queries", allowed: canReadQueries },
    { key: "referrals", label: "Referrals", allowed: canReadReferrals },
    { key: "coupons", label: "Coupons", allowed: canReadCoupons },
  ].filter((tab) => tab.allowed);
  const active = tabs.find((tab) => tab.key === selected)?.key ?? tabs[0]?.key;
  if (!canReadReviews && !canReadQueries && !canReadReferrals && !canReadCoupons) {
    return null;
  }

  return (
    <section
      className={styles.engagementAnalyticsSection}
      aria-label={"Customer engagement and marketing analytics"}
    >
      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 className={styles.panelTitle}>Engagement & Marketing Analytics</h2>

          <p className={styles.panelSubtitle}>
            Reviews, support queries, referral rewards and coupons
          </p>
        </div>
      </div>

      {query.isError && data && (
        <p className={styles.panelMessage} role="status">
          Showing last available analytics. Refresh to try again.
        </p>
      )}

      <nav className={shell.subnav} aria-label="Engagement sections">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.key}
            aria-pressed={active === tab.key}
            onClick={() => setSelected(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {active === "reviews" && <ReviewAnalytics section={data?.reviews} isLoading={isLoading} />}

      {active === "queries" && <QueryAnalytics section={data?.queries} isLoading={isLoading} />}

      {active === "referrals" && (
        <ReferralAnalytics section={data?.referrals} isLoading={isLoading} />
      )}

      {active === "coupons" && (
        <CouponAnalytics
          section={data?.coupons}
          performanceSection={data?.couponPerformance}
          canReadPerformance={canReadCouponPerformance}
          isLoading={isLoading}
        />
      )}
    </section>
  );
}
