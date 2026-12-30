import { useState } from "react";
import {
  IndianRupee,
  TrendingUp,
  Undo2,
  Wallet,
  Landmark,
  Users,
  Receipt,
  Clock,
  ArrowRight,
  Lock,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import MetricCard from "./MetricCard";

import FinancialTrendChart from "./FinancialTrendChart";

import { buildFinancialMetrics, buildFinancialTrends } from "../financialData";

import styles from "../dashboard.module.css";
import shell from "../dashboardShell.module.css";

export default function FinancialAnalytics({ query, dateRange }) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState("collections");

  const data = query.data;

  const metrics = buildFinancialMetrics(data);

  const period = dateRange;

  const trends = buildFinancialTrends(data, period);

  const isLoading = query.isPending && !query.isError;

  const hasData = Boolean(data);

  const isUnavailable = query.isError && !hasData;

  const metricProps = {
    currency: true,

    isLoading,

    isError: query.isError,

    isStale: query.isError && hasData,
  };

  const periodMetrics = [
    {
      label: "Recorded Booking Payments",
      value: metrics?.payments,
      subtitle: "Successful recorded booking payments",
      icon: IndianRupee,
      variant: "iconBookings",
    },
    {
      label: "Booking Refunds",
      value: metrics?.refunds,
      subtitle: "Booking refund events in this period",
      icon: Undo2,
      variant: "iconCancelled",
    },
    {
      label: "Payments Less Refunds",
      value: metrics?.netCollections,
      subtitle: "Recorded payments minus refund events",
      icon: TrendingUp,
      variant: "iconCompleted",
    },
    {
      label: "Gross Commission Snapshot",
      value: metrics?.commissionSnapshot,
      subtitle: "Original booking pricing allocation",
      icon: Landmark,
      variant: "iconCoordinators",
    },
    {
      label: "Coordinator Earning Credits",
      value: metrics?.coordinatorEarnings,
      subtitle: "Coordinator earnings credited to wallets",
      icon: Users,
      variant: "iconBookings",
    },
    {
      label: "GST Snapshot",
      value: metrics?.taxSnapshot,
      subtitle: "Tax recorded in booking pricing",
      icon: Receipt,
      variant: "iconRevenue",
    },
    {
      label: "Paid Withdrawals",
      value: metrics?.paidWithdrawals,
      subtitle: "Withdrawals paid during this period",
      icon: Wallet,
      variant: "iconCompleted",
    },
    {
      label: "Family Research Refunds",
      value: metrics?.familyResearchRefunds,
      subtitle: "Family research wallet refund credits",
      icon: Undo2,
      variant: "iconCancelled",
    },
  ];

  const walletMetrics = [
    {
      label: "Customer Wallets",
      value: metrics?.customerAvailableBalance,
      subtitle: "Current available customer funds",
      icon: Wallet,
      variant: "iconUsers",
    },
    {
      label: "Coordinator Wallets",
      value: metrics?.coordinatorAvailableBalance,
      subtitle: "Current available coordinator funds",
      icon: Wallet,
      variant: "iconCoordinators",
    },
    {
      label: "Reserved Balance",
      value: metrics?.reservedBalance,
      subtitle: "Current reserved wallet funds",
      icon: Lock,
      variant: "iconPending",
    },
    {
      label: "Open Withdrawals",
      value: metrics?.openWithdrawals,
      subtitle: metrics
        ? `${metrics.openWithdrawalCount} open requests`
        : "Pending, approved and processing",
      icon: Clock,
      variant: "iconPending",
    },
  ];

  return (
    <section className={styles.financialAnalyticsSection} aria-label="Financial analytics">
      <div className={styles.analyticsHeader}>
        <div className={styles.panelTitleWrapper}>
          <h2 className={styles.panelTitle}>Financial Analytics</h2>

          <p className={styles.panelSubtitle}>
            Payment activity, earnings, refunds and wallet balances
          </p>
        </div>

        <div className={styles.financialHeaderActions}>
          <span className={styles.dashboardAppliedPeriod}>{dateRange?.label}</span>

          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => navigate("/payments/overview")}
          >
            Financial Overview
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      <nav className={shell.subnav} aria-label="Finance sections">
        <button
          type="button"
          aria-pressed={selected === "collections"}
          onClick={() => setSelected("collections")}
        >
          Collections & refunds
        </button>
        <button
          type="button"
          aria-pressed={selected === "wallets"}
          onClick={() => setSelected("wallets")}
        >
          Wallets & withdrawals
        </button>
      </nav>

      {query.isError && hasData && (
        <p className={styles.financialNotice} role="status">
          Showing last available financial data. Refresh to try again.
        </p>
      )}

      {isUnavailable && (
        <p className={styles.financialNotice} role="alert">
          Financial analytics unavailable. Please refresh.
        </p>
      )}

      {metrics?.missingPaidAmounts > 0 && (
        <p className={styles.financialNotice} role="alert">
          {metrics.missingPaidAmounts} paid booking records have missing payment amounts. Payment
          totals are incomplete.
        </p>
      )}

      {selected === "collections" && (
        <>
          <div className={styles.analyticsMetrics}>
            {periodMetrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} {...metricProps} />
            ))}
          </div>

          {hasData && <FinancialTrendChart data={trends} />}
        </>
      )}

      {selected === "wallets" && (
        <div className={styles.mainPanel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleWrapper}>
              <h3 className={styles.panelTitle}>Current Wallet & Withdrawal Position</h3>

              <p className={styles.panelSubtitle}>
                Current balances, independent of the reporting period
              </p>
            </div>
          </div>

          <div className={styles.analyticsMetrics}>
            {walletMetrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} {...metricProps} />
            ))}
          </div>

          {metrics?.walletMismatchCount > 0 && (
            <p className={styles.financialNotice} role="status">
              {metrics.walletMismatchCount} wallet balance mismatches detected. Review financial
              reconciliation.
            </p>
          )}

          {data?.asOf && (
            <p className={styles.financialPeriodLabel}>
              Last updated:{" "}
              {new Date(data.asOf).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}
              {" IST"}
            </p>
          )}
        </div>
      )}

      <p className={styles.financialDisclaimer}>
        Booking payments may include wallet-funded payments. Refunds may be credited to wallets.
        Payments less refunds is not bank cash flow or recognized accounting revenue. Commission and
        GST values are original pricing snapshots.
      </p>
    </section>
  );
}
