import { financialCurrencyFormatter } from "../financialData";

import styles from "../dashboard.module.css";

const SERIES = [
  {
    key: "payments",
    label: "Booking Payments",
    color: "#2563EB",
  },
  {
    key: "refunds",
    label: "Booking Refunds",
    color: "#F59E0B",
  },
  {
    key: "paidWithdrawals",
    label: "Paid Withdrawals",
    color: "#8B5CF6",
  },
];

const compactFormatter = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function formatMoney(value) {
  return value === null || value === undefined
    ? "Unavailable"
    : financialCurrencyFormatter.format(value);
}

export default function FinancialTrendChart({ data = [] }) {
  const maximum = Math.max(
    1,
    ...data.flatMap((item) => SERIES.map((series) => item[series.key] ?? 0)),
  );

  const hasActivity = data.some((item) => SERIES.some((series) => (item[series.key] ?? 0) > 0));

  const hasIncompleteData = data.some((item) => item.payments === null);

  return (
    <section className={styles.mainPanel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleWrapper}>
          <h3 className={styles.panelTitle}>Monthly Financial Activity</h3>

          <p className={styles.panelSubtitle}>
            Recorded payments, refunds and completed withdrawals
          </p>
        </div>
      </div>

      <div className={styles.financialChartLegend}>
        {SERIES.map((series) => (
          <div key={series.key} className={styles.financialLegendItem}>
            <span
              className={styles.legendDot}
              style={{
                backgroundColor: series.color,
              }}
            />

            {series.label}
          </div>
        ))}
      </div>

      {hasIncompleteData && (
        <p className={styles.financialNotice}>
          Some payment records have missing amounts. Their monthly payment totals are unavailable.
        </p>
      )}

      {!hasActivity && !hasIncompleteData && (
        <p className={styles.panelMessage}>No financial activity in this period.</p>
      )}

      <div className={styles.financialChartScroll}>
        <div
          className={styles.financialChartLayout}
          style={{
            minWidth: Math.max(320, data.length * 65 + 65),
          }}
        >
          <div className={styles.financialAxis}>
            {[1, 0.75, 0.5, 0.25, 0].map((ratio) => (
              <span key={ratio}>₹{compactFormatter.format(maximum * ratio)}</span>
            ))}
          </div>

          <div className={styles.financialChartPlot}>
            {data.map((item) => (
              <div key={item.key} className={styles.financialMonth}>
                <div className={styles.financialBars}>
                  {SERIES.map((series) => {
                    const value = item[series.key];

                    const height = value === null ? 0 : Math.max(0, (value / maximum) * 100);

                    const label = `${item.label} — ` + `${series.label}: ` + formatMoney(value);

                    return (
                      <div
                        key={series.key}
                        className={styles.financialBarTrack}
                        title={label}
                        tabIndex={0}
                        aria-label={label}
                      >
                        <div
                          className={styles.financialBar}
                          style={{
                            height: `${height}%`,
                            backgroundColor: series.color,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>

                <span className={styles.financialMonthLabel}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <details className={styles.financialDetails}>
        <summary>View monthly figures</summary>

        <div className={styles.financialChartScroll}>
          <table data-admin-table className={styles.financialTable}>
            <thead>
              <tr>
                <th>Month</th>
                <th>Payments</th>
                <th>Refunds</th>
                <th>Net Collections</th>
                <th>Paid Withdrawals</th>
              </tr>
            </thead>

            <tbody>
              {data.map((item) => (
                <tr key={item.key}>
                  <td>{item.label}</td>

                  <td>{formatMoney(item.payments)}</td>

                  <td>{formatMoney(item.refunds)}</td>

                  <td>{formatMoney(item.netCollections)}</td>

                  <td>{formatMoney(item.paidWithdrawals)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
