import BookingFinancialCards from "./BookingFinancialCards";
import { CalendarCheck, CheckCircle2, TrendingUp, XCircle } from "lucide-react";

import MetricCard from "./MetricCard";
import StatusDistribution from "./StatusDistribution";

import { formatBookingTrends } from "../dashboardData";

import styles from "../dashboard.module.css";

export default function BookingAnalytics({ query, dateRange }) {
  const data = query.data;

  const summary = data?.summary;

  const chartData = formatBookingTrends(data?.trends ?? []);

  const isLoading = query.isPending && !query.isError;

  const hasData = Boolean(data);

  const isUnavailable = query.isError && !hasData;

  const metricProps = {
    isLoading,
    isError: query.isError,
    isStale: query.isError && hasData,
  };

  return (
    <section className={styles.bookingAnalyticsSection} aria-label="Booking analytics">
      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 className={styles.panelTitle}>Booking Analytics</h2>

          <p className={styles.panelSubtitle}>
            Performance of bookings created in the selected period
          </p>
        </div>

        <span className={styles.dashboardAppliedPeriod}>{dateRange?.label}</span>
      </div>

      {query.isError && hasData && (
        <p className={styles.panelMessage} role="status">
          Showing last available analytics.
        </p>
      )}

      <div className={styles.analyticsMetrics}>
        <MetricCard
          label="Period Bookings"
          value={summary?.totalBookings}
          subtitle="Created in selected period"
          icon={CalendarCheck}
          variant="iconBookings"
          {...metricProps}
        />

        <MetricCard
          label="Completed Bookings"
          value={summary?.completed}
          subtitle="Currently completed"
          icon={CheckCircle2}
          variant="iconCompleted"
          {...metricProps}
        />

        <MetricCard
          label="Completion Rate"
          value={summary?.totalBookings > 0 ? summary.completionRate : undefined}
          suffix="%"
          subtitle="Completed / period bookings"
          icon={TrendingUp}
          variant="iconCompleted"
          {...metricProps}
        />

        <MetricCard
          label="Cancellation Rate"
          value={summary?.totalBookings > 0 ? summary.cancellationRate : undefined}
          suffix="%"
          subtitle="Cancelled / period bookings"
          icon={XCircle}
          variant="iconCancelled"
          {...metricProps}
        />
      </div>

      <BookingFinancialCards section={data?.financials} query={query} period />

      <div className={styles.mainPanel}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>Booking Volume & Trends</h3>

          <p className={styles.panelSubtitle}>Number of bookings created in each interval</p>
        </div>

        <div className={styles.chartContainer}>
          {isLoading ? (
            <p className={styles.panelMessage} role="status">
              Loading booking trends...
            </p>
          ) : isUnavailable ? (
            <p className={styles.panelMessage} role="alert">
              Booking analytics unavailable. Please refresh.
            </p>
          ) : (
            <>
              {summary?.totalBookings === 0 && (
                <p className={styles.panelMessage}>No bookings in this period.</p>
              )}

              <div className={styles.chartBarsWrapper}>
                {chartData.map((item) => (
                  <div
                    key={item.fromDate}
                    className={styles.barCol}
                    tabIndex={0}
                    aria-label={`${item.label}: ${item.value}`}
                    title={`${item.label}: ${item.value}`}
                  >
                    <div className={styles.barTooltip}>{item.value}</div>

                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{
                          height: `${item.height}%`,

                          backgroundColor: item.color,
                        }}
                      />
                    </div>

                    <span className={styles.barLabel}>{item.label}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {hasData && (
        <div className={styles.distributionGrid}>
          <StatusDistribution
            title="Booking Status"
            subtitle="Current booking lifecycle status"
            items={data.bookingStatuses}
          />

          <StatusDistribution
            title="Payment Status"
            subtitle="Current booking payment status"
            items={data.paymentStatuses}
          />
        </div>
      )}
    </section>
  );
}
