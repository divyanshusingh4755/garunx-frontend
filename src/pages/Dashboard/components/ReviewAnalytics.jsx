import { Star } from "lucide-react";

import EngagementPanel from "./EngagementPanel";

import EngagementMetricGrid from "./EngagementMetricGrid";

import StatusDistribution from "./StatusDistribution";

import RankingChart from "./RankingChart";

import styles from "../dashboard.module.css";

export default function ReviewAnalytics({ section, isLoading }) {
  return (
    <EngagementPanel
      title="Review Analytics"
      subtitle={"Customer ratings, review visibility " + "and moderation"}
      icon={Star}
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
                  label: "Total Reviews",
                  value: summary.totalReviews,
                },

                {
                  label: "Customer Reviews",
                  value: summary.customerReviews,
                },

                {
                  label: "Coordinator Reviews",
                  value: summary.coordinatorReviews,
                },

                {
                  label: "Average Customer Rating",

                  value: summary.averageCustomerRating,

                  suffix: " / 5",

                  description: `${summary.ratedCustomerReviews} ` + "published ratings",
                },

                {
                  label: "Published Reviews",

                  value: summary.publishedReviews,
                },

                {
                  label: "Flagged Reviews",

                  value: summary.flaggedReviews,
                },
              ]}
            />

            <div className={styles.engagementCharts}>
              <RankingChart
                title="Customer Ratings"
                subtitle={"Published customer-to-coordinator reviews"}
                section={{
                  status: "success",
                  data: data.ratings,
                }}
                color="#eab308"
                unit="reviews"
              />

              <StatusDistribution
                title="Review Visibility"
                subtitle={"Non-deleted reviews"}
                items={data.visibility}
              />

              <StatusDistribution
                title="Moderation Status"
                subtitle={"Clean and flagged reviews"}
                items={data.moderation}
              />

              <StatusDistribution
                title="Review Direction"
                subtitle={"Customer and coordinator reviews"}
                items={data.directions}
              />
            </div>
          </>
        );
      }}
    </EngagementPanel>
  );
}
