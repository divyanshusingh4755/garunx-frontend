import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../hooks/usePermission";
import {
  fetchPaymentIncidents,
  resolvePaymentIncident,
  incidentDomain,
} from "../../services/paymentIncidentServices";
import { paymentApiError } from "./paymentApiError";
import s from "../Booking/bookingOperations.module.css";
const label = (v) => (v ? String(v).replaceAll("_", " ") : "—");
const date = (v) => (v ? new Date(v).toLocaleString("en-IN") : "—");
const id = (v) => (typeof v === "string" ? v : v?._id);
const money = (n, c) =>
  typeof n === "number" ? `${c || "INR"} ${n.toLocaleString("en-IN")}` : "—";
export default function PaymentIncidents() {
  const { canAccess } = usePermission(),
    client = useQueryClient();
  const [status, setStatus] = useState("OPEN"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState(null),
    [action, setAction] = useState(""),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const lock = useRef(false);
  const q = useQuery({
    queryKey: ["payment-incidents", status, page],
    queryFn: () => fetchPaymentIncidents(status, page),
    retry: false,
  });
  const item = q.data?.items.find((i) => i._id === selected);
  const domain = incidentDomain(item);
  const canResolve = Boolean(
    domain &&
    item?.status === "OPEN" &&
    canAccess("finance.refund_read") &&
    canAccess(domain === "booking" ? "booking.refund" : "family_research.refund"),
  );
  const clear = () => {
    setSelected(null);
    setAction("");
    setReason("");
    setConfirmed(false);
    setError("");
  };
  const submit = async (e) => {
    e.preventDefault();
    if (
      lock.current ||
      q.isFetching ||
      q.isError ||
      !canResolve ||
      !confirmed ||
      !action ||
      reason.trim().length < 3
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await resolvePaymentIncident(item, action, reason);
      clear();
      setMessage("Resolution confirmed by the backend. See Resolved for the record.");
      await Promise.allSettled(
        [
          "dashboard",
          "payment-incidents",
          "finance-overview",
          "admin-refunds",
          "admin-refund",
          "admin-ledger",
          "admin-ledger-detail",
          "admin-wallets",
          "admin-wallet",
          "admin-wallet-history",
          "finance-reconciliation",
          "admin-booking-payments",
          "bookings",
          "booking",
          "bookingSupplement",
          "bookingReview",
          "familyResearchRequest",
          "familyResearchRequests",
          "familyResearchRefunds",
        ].map((k) => client.invalidateQueries({ queryKey: [k] })),
      );
    } catch (e) {
      setError(e?.response || e?.request ? paymentApiError(e) : e?.message || "Resolution failed.");
      await q.refetch();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <main className={s.page}>
      <div className={s.header}>
        <div>
          <h1>Payment incidents</h1>
          <p className={s.sub}>
            Review captured payments that require manual reconciliation. All resolutions are
            verified by the backend.
          </p>
        </div>
        <Link className={s.btn} to="/payments/refunds">
          Refunds
        </Link>
      </div>
      <div className={s.actions}>
        {["OPEN", "RESOLVED"].map((v) => (
          <button
            key={v}
            className={status === v ? s.primary : s.btn}
            aria-pressed={status === v}
            disabled={busy}
            onClick={() => {
              setStatus(v);
              setPage(1);
              clear();
              setMessage("");
            }}
          >
            {v === "OPEN" ? "Open incidents" : "Resolved history"}
          </button>
        ))}
        <button className={s.btn} disabled={busy || q.isFetching} onClick={() => q.refetch()}>
          Refresh
        </button>
      </div>
      {message && (
        <div className={s.success} role="status">
          {message}
        </div>
      )}
      {error && (
        <div className={s.error} role="alert">
          {error}
        </div>
      )}
      {q.isError ? (
        <div className={s.error} role="alert">
          {paymentApiError(q.error)}{" "}
          <button className={s.btn} onClick={() => q.refetch()}>
            Retry
          </button>
        </div>
      ) : q.isLoading ? (
        <p role="status">Loading incidents…</p>
      ) : (
        <section className={s.card}>
          <div className={s.tableWrap}>
            <table data-admin-table className={s.table}>
              <thead>
                <tr>
                  {[
                    "Related record",
                    "Reason",
                    "Amount",
                    "Provider payment",
                    "First seen",
                    "Status",
                    "Action",
                  ].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.data?.items.map((i) => (
                  <tr key={i._id}>
                    <td>
                      {incidentDomain(i) === "booking" ? (
                        canAccess("booking.read") ? (
                          <Link to={`/booking/${id(i.bookingId)}`}>Booking: {id(i.bookingId)}</Link>
                        ) : (
                          id(i.bookingId)
                        )
                      ) : incidentDomain(i) === "research" ? (
                        canAccess("family_research.read") ? (
                          <Link to={`/family-tree/research-requests/${id(i.researchRequestId)}`}>
                            Research: {id(i.researchRequestId)}
                          </Link>
                        ) : (
                          id(i.researchRequestId)
                        )
                      ) : (
                        "Unknown record"
                      )}
                    </td>
                    <td>{label(i.reason)}</td>
                    <td>{money(i.amount, i.currency)}</td>
                    <td>{i.providerPaymentId || "—"}</td>
                    <td>{date(i.firstSeenAt)}</td>
                    <td>
                      <span className={s.badge}>{label(i.status)}</span>
                    </td>
                    <td>
                      <button
                        className={s.btn}
                        disabled={busy || q.isFetching}
                        onClick={() => {
                          clear();
                          setSelected(i._id);
                        }}
                      >
                        {i.status === "OPEN" ? "Review" : "View resolution"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!q.data?.items.length && <p className={s.empty}>No {status.toLowerCase()} incidents.</p>}
          <div className={s.actions}>
            <button
              className={s.btn}
              disabled={page === 1 || busy || q.isFetching}
              onClick={() => {
                clear();
                setPage((p) => p - 1);
              }}
            >
              Previous
            </button>
            <span>
              Page {page} · {q.data?.total ?? 0} records
            </span>
            <button
              className={s.btn}
              disabled={page * 17 >= (q.data?.total ?? 0) || page >= 10000 || busy || q.isFetching}
              onClick={() => {
                clear();
                setPage((p) => p + 1);
              }}
            >
              Next
            </button>
          </div>
        </section>
      )}
      {item && (
        <section className={s.card}>
          <div className={s.header}>
            <h2>Incident details</h2>
            <button className={s.btn} disabled={busy} onClick={clear}>
              Close
            </button>
          </div>
          <div className={s.grid}>
            {[
              ["Incident ID", item._id],
              ["Provider order", item.providerOrderId],
              ["Provider payment", item.providerPaymentId],
              ["Last seen", date(item.lastSeenAt)],
              ["Resolution", label(item.resolution?.action)],
              ["Reason", item.resolution?.reason],
              ["Resolved by", id(item.resolution?.actorId)],
              ["Resolved at", date(item.resolution?.resolvedAt)],
              ["Gateway refund IDs", item.resolution?.providerRefundIds?.join(", ")],
            ].map(([k, v]) => (
              <div className={s.field} key={k}>
                <span>{k}</span>
                <div className={s.value}>{v || "—"}</div>
              </div>
            ))}
          </div>
          {item.status === "OPEN" &&
            (canResolve ? (
              <form className={s.form} style={{ marginTop: 20 }} onSubmit={submit}>
                <label className={s.field}>
                  <span>Resolution</span>
                  <select
                    aria-label="Resolution"
                    className={s.input}
                    value={action}
                    disabled={busy}
                    required
                    onChange={(e) => {
                      setAction(e.target.value);
                      setConfirmed(false);
                    }}
                  >
                    <option value="">Choose action</option>
                    <option value="APPLY_PAYMENT">Apply verified payment</option>
                    <option value="RECORD_GATEWAY_REFUND">Record existing gateway refund</option>
                  </select>
                </label>
                {action && (
                  <div className={s.notice}>
                    {action === "APPLY_PAYMENT"
                      ? "The backend checks capture, amount and current record state before applying payment."
                      : "This records an already completed gateway refund after verification. It does not initiate a refund or transfer money."}
                  </div>
                )}
                <label className={s.field}>
                  <span>Reason (required)</span>
                  <textarea
                    className={s.input}
                    required
                    minLength={3}
                    maxLength={500}
                    value={reason}
                    disabled={busy}
                    onChange={(e) => {
                      setReason(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                </label>
                <label className={s.check}>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    disabled={busy || !action}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />{" "}
                  I have reviewed the payment details and confirm this resolution.
                </label>
                <button
                  className={s.primary}
                  disabled={
                    busy ||
                    q.isFetching ||
                    q.isError ||
                    !confirmed ||
                    !action ||
                    reason.trim().length < 3
                  }
                >
                  {busy ? "Resolving…" : "Confirm resolution"}
                </button>
              </form>
            ) : (
              <p className={s.notice}>
                You do not have permission to resolve this incident or its related record is
                unavailable.
              </p>
            ))}
        </section>
      )}
    </main>
  );
}
