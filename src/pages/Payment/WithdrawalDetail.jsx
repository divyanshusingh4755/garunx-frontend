import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "../../api/axiosInstance";
import styles from "./withdrawalDetail.module.css";
const money = (v) =>
  typeof v === "number"
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(v)
    : "—";
const date = (v) => (v ? new Date(v).toLocaleString("en-IN") : "—");
const idOf = (v) => (typeof v === "string" ? v : v?._id);
const person = (v, role) => {
  const id = idOf(v);
  const name = v?.fullName || id || "—";
  return id && ["USER", "COORDINATOR"].includes(role) ? (
    <Link to={`/${role === "USER" ? "users" : "coordinators"}/${id}`}>{name}</Link>
  ) : (
    name
  );
};
const Section = ({ title, fields, children }) => (
  <section className={styles.section}>
    <h2>{title}</h2>
    {fields && (
      <div className={styles.grid}>
        {fields.map(([label, value]) => (
          <div className={styles.field} key={label}>
            <span>{label}</span>
            <div>{value ?? "—"}</div>
          </div>
        ))}
      </div>
    )}
    {children}
  </section>
);
export default function WithdrawalDetail() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ["withdrawal-detail", id],
    queryFn: async () => (await axios.get(`/withdrawals/admin/${id}`)).data.data,
  });
  if (q.isLoading) return <div className={styles.page}>Loading withdrawal…</div>;
  if (q.isError || !q.data)
    return (
      <div className={styles.page}>
        <Link to="/payments/withdrawals">Back to withdrawals</Link>
        <p>{q.error?.response?.data?.message || "Unable to load withdrawal"}</p>
        <button onClick={() => q.refetch()}>Retry</button>
      </div>
    );
  const d = q.data,
    w = d.wallet,
    b = d.destinationSnapshot || {};
  const transactions = (rows) => (
    <div className={styles.scroll}>
      <table data-admin-table>
        <thead>
          <tr>
            {[
              "Date",
              "Type",
              "Amount",
              "Available before",
              "Available after",
              "Related record",
            ].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t._id}>
              <td>{date(t.createdAt)}</td>
              <td>{t.type}</td>
              <td>
                {t.direction === "DEBIT" ? "−" : "+"}
                {money(t.amount)}
              </td>
              <td>{money(t.balanceBefore)}</td>
              <td>{money(t.balanceAfter)}</td>
              <td>
                {t.bookingId ? (
                  <Link to={`/booking/${idOf(t.bookingId)}`}>{idOf(t.bookingId)}</Link>
                ) : t.withdrawalRequestId ? (
                  <Link to={`/payments/withdrawals/${idOf(t.withdrawalRequestId)}`}>
                    {idOf(t.withdrawalRequestId)}
                  </Link>
                ) : (
                  t.reference || "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No transactions recorded.</p>}
    </div>
  );
  return (
    <main className={styles.page}>
      <Link to="/payments/withdrawals">← Withdrawal Requests</Link>
      <h1>Withdrawal Details</h1>
      <Section
        title="Withdrawal Information"
        fields={[
          ["Withdrawal ID", d._id],
          ["Requested by", person(d.ownerId, d.ownerRole)],
          ["User type", d.ownerRole],
          ["Amount", money(d.amount)],
          ["Status", d.status],
          ["Requested on", date(d.requestedAt)],
        ]}
      />
      <Section
        title="Payment & Destination"
        fields={[
          ["Payment method", d.paymentMethod],
          ["Payment reference", d.paymentReference],
          ["Bank", b.bankName],
          ["Account holder", b.accountHolderName],
          ["Account number", b.accountNumber ? "••••" + String(b.accountNumber).slice(-4) : "—"],
          ["IFSC", b.ifscCode],
          ["Paid on", date(d.paidAt)],
          ["Admin notes", d.adminNotes],
        ]}
      />
      <Section
        title="Status History"
        fields={[
          ["Approved on", date(d.approvedAt)],
          ["Approved by", person(d.approvedBy)],
          ["Processing on", date(d.processingAt)],
          ["Processed by", person(d.processingBy)],
          ["Paid on", date(d.paidAt)],
          ["Paid by", person(d.paidBy)],
          ["Rejected on", date(d.rejectedAt)],
          ["Rejected by", person(d.rejectedBy)],
          ["Rejection reason", d.rejectionReason],
          ["Cancelled on", date(d.cancelledAt)],
          ["Cancellation reason", d.cancellationReason],
        ]}
      />
      <Section
        title="Current Wallet Balances"
        fields={[
          ["Available", money(w?.availableBalance)],
          ["Reserved", money(w?.reservedBalance)],
          ["Lifetime credits", money(w?.lifetimeCredits)],
          ["Lifetime debits", money(w?.lifetimeDebits)],
        ]}
      />
      <Section title="Withdrawal Settlement Transactions">
        {Array.isArray(d.settlementTransactions) ? (
          transactions(d.settlementTransactions)
        ) : (
          <p>Settlement history is unavailable from the current backend.</p>
        )}
      </Section>
      <Section title="Related Wallet Activity (latest 50)">
        <p>
          Wallet activity is not an exact allocation of earnings to this withdrawal. Available
          balances exclude reserved funds.
        </p>
        {Array.isArray(d.recentTransactions) ? (
          transactions(d.recentTransactions)
        ) : (
          <p>Wallet history is unavailable from the current backend.</p>
        )}
      </Section>
    </main>
  );
}
