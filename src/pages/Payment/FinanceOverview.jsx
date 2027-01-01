import PermissionGuard from "../../components/RBAC/PermissionGuard";
import FinanceReconciliation from "./FinanceReconciliation";
import { paymentApiError } from "./paymentApiError";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "../../api/axiosInstance";
import detail from "./withdrawalDetail.module.css";
import styles from "./financeOverview.module.css";
const money = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ?? 0), 0);
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const Cards = ({ items }) => (
  <div className={styles.cards}>
    {items.map(([label, value, path]) => (
      <div className={styles.metric} key={label}>
        <span>{label}</span>
        <strong>{value}</strong>
        {path && <Link to={path}>View records</Link>}
      </div>
    ))}
  </div>
);
export default function FinanceOverview() {
  const [dates, setDates] = useState(() => ({
    startDate: today().slice(0, 7) + "-01",
    endDate: today(),
  }));
  const [period, setPeriod] = useState(dates);
  const q = useQuery({
    retry: false,
    queryKey: ["finance-overview", period],
    queryFn: async () =>
      (await axios.get("/booking/admin/finance-overview", { params: period, timeout: 30000 })).data
        .data,
  });
  const d = q.data;
  const months = d
    ? [...new Set([...d.payments, ...d.refunds, ...d.paidWithdrawals].map((r) => r._id))].sort()
    : [];
  const amount = (rows, id, key) => rows.find((r) => r._id === id)?.[key] ?? 0;
  const ledger = (type, direction) =>
    sum(
      d.ledger.filter((r) => r._id.type === type && r._id.direction === direction),
      "amount",
    );
  return (
    <main className={detail.page}>
      <h1>Financial Overview</h1>
      <PermissionGuard capabilities={["finance.refund_read"]}>
        <Link to="/payments/incidents">Review payment incidents</Link>
      </PermissionGuard>
      <form
        className={styles.filters}
        onSubmit={(e) => {
          e.preventDefault();
          setPeriod({ ...dates });
        }}
      >
        <label>
          From{" "}
          <input
            required
            type="date"
            value={dates.startDate}
            max={dates.endDate}
            onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
          />
        </label>
        <label>
          To{" "}
          <input
            required
            type="date"
            value={dates.endDate}
            min={dates.startDate}
            onChange={(e) => setDates({ ...dates, endDate: e.target.value })}
          />
        </label>
        <button type="submit">Apply</button>
        <button type="button" onClick={() => q.refetch()}>
          Refresh
        </button>
      </form>
      <p>
        Reporting period: {period.startDate} to {period.endDate} (IST). Wallet balances and open
        withdrawals are current, not historical.
      </p>
      {q.isError ? (
        <p role="alert">{paymentApiError(q.error)}</p>
      ) : q.isLoading ? (
        <div role="status" className={styles.loading}>
          Loading financial overview…
        </div>
      ) : d ? (
        <>
          <section className={detail.section}>
            <h2>Booking payment activity</h2>
            <Cards
              items={[
                ["Recorded booking payments", money(sum(d.payments, "paid")), "/payments/bookings"],
                ["Booking refunds issued", money(sum(d.refunds, "amount")), "/payments/refunds"],
                [
                  "Payments less refund events",
                  sum(d.payments, "missingPaid")
                    ? "Incomplete"
                    : money(sum(d.payments, "paid") - sum(d.refunds, "amount")),
                ],
                ["Paid booking count", sum(d.payments, "count")],
              ]}
            />
            <p>
              Refunds are wallet credits, not necessarily external cash outflows. This difference is
              not bank cash or accounting revenue. Missing payment amounts:{" "}
              {sum(d.payments, "missingPaid")}.
            </p>
          </section>
          <section className={detail.section}>
            <h2>Pricing snapshots for paid bookings</h2>
            <Cards
              items={[
                ["Gross commission snapshot", money(sum(d.payments, "commissionSnapshot"))],
                ["GST snapshot", money(sum(d.payments, "taxSnapshot"))],
                ["Coordinator payable snapshot", money(sum(d.payments, "coordinatorSnapshot"))],
                ["Discount snapshot", money(sum(d.payments, "discount"))],
              ]}
            />
            <p>
              Original pricing allocations before refund adjustments; not recognized revenue, tax
              remittance or current payable liabilities.
            </p>
          </section>
          <section className={detail.section}>
            <h2>Wallet liabilities — current</h2>
            <Cards
              items={[
                [
                  "Customer available",
                  money(
                    sum(
                      d.wallets.filter((r) => r._id === "USER"),
                      "available",
                    ),
                  ),
                  "/payments/wallets",
                ],
                [
                  "Coordinator available",
                  money(
                    sum(
                      d.wallets.filter((r) => r._id === "COORDINATOR"),
                      "available",
                    ),
                  ),
                  "/payments/wallets",
                ],
                ["Reserved balances", money(sum(d.wallets, "reserved"))],
                [
                  "Total wallet balances",
                  money(sum(d.wallets, "available") + sum(d.wallets, "reserved")),
                ],
              ]}
            />
          </section>
          <section className={detail.section}>
            <h2>Withdrawals and ledger activity</h2>
            <Cards
              items={[
                [
                  "Pending withdrawals (current)",
                  money(amount(d.withdrawals, "PENDING", "amount")),
                  "/payments/withdrawals",
                ],
                [
                  "Approved withdrawals (current)",
                  money(amount(d.withdrawals, "APPROVED", "amount")),
                ],
                [
                  "Processing withdrawals (current)",
                  money(amount(d.withdrawals, "PROCESSING", "amount")),
                ],
                ["Paid withdrawals (period)", money(sum(d.paidWithdrawals, "amount"))],
                [
                  "Coordinator earning credits",
                  money(ledger("COORDINATOR_EARNING", "CREDIT")),
                  "/payments/transactions",
                ],
                [
                  "Coordinator earning reversals",
                  money(ledger("COORDINATOR_EARNING_REVERSAL", "DEBIT")),
                ],
                ["Withdrawal ledger debits", money(ledger("WITHDRAWAL", "DEBIT"))],
                ["Booking refund credits", money(ledger("BOOKING_REFUND", "CREDIT"))],
                [
                  "Family research refund credits",
                  money(ledger("FAMILY_RESEARCH_REFUND", "CREDIT")),
                ],
              ]}
            />
          </section>
          <section className={detail.section}>
            <h2>Monthly financial activity</h2>
            <div className={detail.scroll}>
              <table data-admin-table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Booking payments</th>
                    <th>Booking refunds</th>
                    <th>Paid withdrawals</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m}>
                      <td>{m}</td>
                      <td>{money(amount(d.payments, m, "paid"))}</td>
                      <td>{money(amount(d.refunds, m, "amount"))}</td>
                      <td>{money(amount(d.paidWithdrawals, m, "amount"))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!months.length && <p>No recorded activity in this period.</p>}
            </div>
          </section>
          <section className={detail.section}>
            <h2>Preliminary reconciliation</h2>
            <Cards
              items={[
                [
                  "Wallet balance equation mismatches",
                  d.walletBalanceMismatchCount,
                  "/payments/wallets",
                ],
                [
                  "Reserved less open withdrawal amounts",
                  money(sum(d.wallets, "reserved") - sum(d.withdrawals, "amount")),
                  "/payments/withdrawals",
                ],
                [
                  "Automatic booking refunds",
                  money(sum(d.refunds, "automatic")),
                  "/payments/refunds",
                ],
                ["Manual booking refunds", money(sum(d.refunds, "manual"))],
                [
                  "Unclassified booking refunds",
                  money(
                    sum(d.refunds, "amount") -
                      sum(d.refunds, "automatic") -
                      sum(d.refunds, "manual"),
                  ),
                ],
              ]}
            />
            <p>
              These are screening checks, not a full audit. Concurrent updates can temporarily
              affect totals. Last loaded: {new Date(d.asOf).toLocaleString("en-IN")}
            </p>
          </section>
        </>
      ) : null}
      <FinanceReconciliation />
    </main>
  );
}
