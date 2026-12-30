import { TicketPercent } from "lucide-react";

import EngagementPanel from "./EngagementPanel";

import EngagementMetricGrid from "./EngagementMetricGrid";

import StatusDistribution from "./StatusDistribution";

import RankingChart from "./RankingChart";

import styles from "../dashboard.module.css";

export default function CouponAnalytics({
  section,
  performanceSection,
  canReadPerformance,
  isLoading,
}) {
  return (
    <EngagementPanel
      title="Coupon Analytics"
      subtitle={"Promotional availability and recorded usage"}
      icon={TicketPercent}
      section={section}
      isLoading={isLoading}
    >
      {(data) => {
        const summary = data.summary;

        const performance =
          performanceSection?.status === "success" ? performanceSection.data : null;

        return (
          <>
            <EngagementMetricGrid
              metrics={[
                {
                  label: "Total Coupons",

                  value: summary.totalCoupons,
                },

                {
                  label: "Active Flag",

                  value: summary.administrativelyActive,
                },

                {
                  label: "Potentially Available",

                  value: summary.potentiallyAvailable,
                },

                {
                  label: "Inactive",

                  value: summary.inactiveCoupons,
                },

                {
                  label: "Expired",

                  value: summary.expiredCoupons,
                },

                {
                  label: "Upcoming",

                  value: summary.upcomingCoupons,
                },

                {
                  label: "Exhausted",

                  value: summary.exhaustedCoupons,
                },

                {
                  label: "Recorded Usage",

                  value: summary.recordedUsageCount,
                },

                {
                  label: "User-Specific Coupons",

                  value: summary.userSpecificCoupons,
                },
              ]}
            />

            <div className={styles.engagementCharts}>
              <StatusDistribution
                title="Coupon Availability"
                subtitle={"Mutually exclusive availability states"}
                items={data.statuses}
              />

              <StatusDistribution
                title="Coupon Applicability"
                subtitle={"General, service, package and referral"}
                items={data.applicability}
              />

              <StatusDistribution
                title="Discount Types"
                subtitle={"Fixed and percentage coupons"}
                items={data.discountTypes}
              />

              <RankingChart
                title="Most Used Coupons"
                subtitle={"Top ten by recorded usage counter"}
                section={{
                  status: "success",
                  data: data.mostUsed,
                }}
                color="#7c3aed"
                unit="uses"
              />
            </div>

            <p className={styles.catalogueFootnote}>
              Potential availability does not guarantee eligibility for a particular customer or
              order.
            </p>

            {canReadPerformance && performanceSection?.status !== "forbidden" && (
              <div className={styles.couponPerformance}>
                <h4 className={styles.engagementSubheading}>Historical Booking Performance</h4>

                {!performance ? (
                  <p className={styles.panelMessage} role="alert">
                    Booking coupon performance unavailable.
                  </p>
                ) : (
                  <>
                    <EngagementMetricGrid
                      metrics={[
                        {
                          label: "Qualifying Coupon Bookings",

                          value: performance.summary.qualifyingBookings,
                        },

                        {
                          label: "Recorded Booking Discount",

                          value: performance.summary.recordedDiscount,

                          currency: true,
                        },

                        {
                          label: "Average Recorded Discount",

                          value: performance.summary.averageRecordedDiscount,

                          currency: true,
                        },
                      ]}
                    />

                    <RankingChart
                      title={"Coupon Booking Performance"}
                      subtitle={"Top ten by qualifying paid bookings"}
                      section={{
                        status: "success",

                        data: performance.ranking,
                      }}
                      color="#0d9488"
                      unit="bookings"
                    />

                    {performance.summary.missingDiscountRecords > 0 && (
                      <p className={styles.catalogueFootnote}>
                        Some bookings have missing or invalid discount records.
                      </p>
                    )}

                    <p className={styles.catalogueFootnote}>
                      Recorded pricing discounts on paid or partially refunded coupon-associated
                      bookings, excluding cancelled, expired and deleted bookings. These are not net
                      promotional expenses after refunds.
                    </p>
                  </>
                )}
              </div>
            )}
          </>
        );
      }}
    </EngagementPanel>
  );
}
