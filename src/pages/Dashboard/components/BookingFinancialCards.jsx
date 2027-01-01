import { IndianRupee, Undo2, Wallet, CalendarCheck } from "lucide-react";
import MetricCard from "./MetricCard";
import { readBookingFinancials } from "../dashboardContracts.mjs";
import styles from "../dashboard.module.css";
import shell from "../dashboardShell.module.css";

export default function BookingFinancialCards({ section, query, period = false }) {
  const f = readBookingFinancials(section),
    loading = query.isPending && !query.isError;
  const metrics = [
    [
      "Gross captured",
      "grossCapturedAmount",
      "Actual booking payments captured",
      IndianRupee,
      true,
    ],
    [
      "Successful refunds",
      "successfulRefundAmount",
      "Refunded from captured booking payments",
      Undo2,
      true,
    ],
    [
      "Net captured value",
      "netRevenueAfterRefunds",
      "Gross captured minus successful refunds",
      Wallet,
      true,
    ],
    [
      "Captured booking records",
      "capturedBookingCount",
      "Captured or potentially inconsistent records",
      CalendarCheck,
      false,
    ],
  ];
  return (
    <section aria-label="Booking financial totals">
      <div className={shell.sectionHeader}>
        <div>
          <h2>Booking financial totals</h2>
          <p>
            {period
              ? "Bookings created in the selected period (not cashflow by transaction date)."
              : "All current booking records (not a transaction-date cashflow report)."}
          </p>
        </div>
      </div>
      {!loading && f.status !== "complete" && (
        <p role="status" className={shell.inlineNotice}>
          {f.status === "incomplete"
            ? `Financial totals withheld: ${f.invalidPaymentCount} inconsistent payment record(s), or invalid aggregate amounts. Review booking payments.`
            : "Booking financial totals unavailable. Check the backend version or refresh."}
        </p>
      )}
      <div className={styles.analyticsMetrics}>
        {metrics.map(([label, key, subtitle, icon, currency]) => (
          <MetricCard
            key={key}
            label={label}
            value={f[key]}
            subtitle={subtitle}
            icon={icon}
            currency={currency}
            variant="iconRevenue"
            isLoading={loading}
            isError={query.isError || f.status === "unavailable"}
            isStale={query.isError && f[key] != null}
          />
        ))}
      </div>
    </section>
  );
}
