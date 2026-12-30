import { Gift } from "lucide-react";

import EngagementPanel from "./EngagementPanel";

import EngagementMetricGrid from "./EngagementMetricGrid";

import StatusDistribution from "./StatusDistribution";

import styles from "../dashboard.module.css";

export default function ReferralAnalytics({ section, isLoading }) {
  return (
    <EngagementPanel
      title="Referral Analytics"
      subtitle={"Referral participation and reward issuance"}
      icon={Gift}
      section={section}
      isLoading={isLoading}
    >
      {(data) => {
        const summary = data.summary;

        return (
          <>
            <EngagementMetricGrid
              metrics={[
                {
                  label: "Reward Records",

                  value: summary.totalRewardRecords,
                },

                {
                  label: "Unique Referrers",

                  value: summary.distinctReferrers,
                },

                {
                  label: "Referred Users",

                  value: summary.distinctReferredUsers,
                },

                {
                  label: "Awarded Rewards",

                  value: summary.awardedRewards,
                },

                {
                  label: "Pending Rewards",

                  value: summary.pendingRewards,
                },

                {
                  label: "Failed Rewards",

                  value: summary.failedRewards,
                },

                {
                  label: "Reward Award Rate",

                  value: summary.awardRate,

                  suffix: "%",
                },

                {
                  label: "Referrer Coupon Value",

                  value: summary.referrerCouponValue,

                  currency: true,
                },

                {
                  label: "Referred Coupon Value",

                  value: summary.referredCouponValue,

                  currency: true,
                },

                {
                  label: "Total Awarded Coupon Value",

                  value: summary.totalAwardedCouponValue,

                  currency: true,
                },
              ]}
            />

            <StatusDistribution
              title="Referral Reward Status"
              subtitle={"Pending, awarded and failed rewards"}
              items={data.statuses}
            />

            <p className={styles.catalogueFootnote}>
              Awarded reward amounts represent issued coupon face values, not cash payments or
              redeemed discounts. Participation counts cover users with recorded referral rewards.
            </p>
          </>
        );
      }}
    </EngagementPanel>
  );
}
