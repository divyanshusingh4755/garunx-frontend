import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "../../hooks/usePermission";
import {
  bookingError,
  getBookingInvoice,
  getReviewHistory,
  submitBookingAction,
} from "../../services/bookingServices";
import {
  actionPayload,
  bookingActions,
  reviewActions,
  date,
  label,
  money,
  idOf,
  paid,
} from "./bookingRules.mjs";
import s from "./bookingOperations.module.css";

export const Field = ({ name, children }) => (
  <div className={s.field}>
    <span>{name}</span>
    <div className={s.value}>{children ?? "—"}</div>
  </div>
);
export const Badge = ({ value, warning = false }) => (
  <span className={s.badge + " " + (warning ? s.warning : "")}>{label(value)}</span>
);
export const ErrorBox = ({ error, retry }) => (
  <div className={s.error} role="alert">
    {bookingError(error)}{" "}
    {retry && (
      <button className={s.btn} onClick={retry}>
        Retry
      </button>
    )}
  </div>
);
const displayName = (value, names = {}) => {
  const id = idOf(value);
  return value?.fullName || (id && names[id.toLowerCase()]) || (id ? "Name unavailable" : "—");
};
const actorLabel = (value, role, names) => {
  const name = displayName(value, names);
  return role ? (role === "SYSTEM" && !idOf(value) ? "System" : `${label(role)} · ${name}`) : name;
};
const Coordinator = ({ value, names }) => {
  const id = idOf(value);
  const name = displayName(value, names);
  return id && name !== "Name unavailable" ? <Link to={"/coordinators/" + id}>{name}</Link> : name;
};
const Records = ({ headers, rows, empty = "No records." }) =>
  rows.length ? (
    <div className={s.tableWrap}>
      <table data-admin-table className={s.table}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className={s.empty}>{empty}</div>
  );

export function BookingLifecycle({ booking: b, supplement, refresh }) {
  const a = b.assignment || {},
    r = a.reassignment,
    p = a.pendingReschedule,
    c = b.cancellation,
    st = b.coordinatorSettlement;
  const populated = supplement?.data?.assignment?.requests || [];
  const names = { ...b.actorNames };
  for (const person of [
    b.userId,
    a.assignedCoordinatorId,
    ...populated.map((x) => x.coordinator),
    ...(a.requests || []).map((x) => x.coordinatorId),
  ]) {
    const key = idOf(person);
    if (key && person?.fullName) names[key.toLowerCase()] = person.fullName;
  }
  return (
    <div className={s.page}>
      <div className={s.card}>
        <div className={s.header}>
          <h3>Assignment & scheduling</h3>
          <button className={s.btn} onClick={refresh}>
            Refresh booking
          </button>
        </div>
        <div className={s.grid}>
          <Field name="Assignment status">
            <Badge value={a.status} />
          </Field>
          <Field name="Assigned coordinator">
            <Coordinator names={names} value={a.assignedCoordinatorId} />
          </Field>
          <Field name="Assignment type">{label(a.assignmentType)}</Field>
          <Field name="Round">{a.currentRound}</Field>
          <Field name="Assigned at (IST)">{date(a.assignedAt)}</Field>
          <Field name="Accepted at (IST)">{date(a.coordinatorAcceptedAt)}</Field>
          <Field name="Response deadline (IST)">{date(a.responseDeadlineAt)}</Field>
          <Field name="Selection deadline (IST)">{date(a.assignmentExpiresAt)}</Field>
          <Field name="Scheduled at (IST)">{date(b.scheduledAt)}</Field>
          <Field name="Assigned by">{displayName(a.assignedBy, names)}</Field>
        </div>
      </div>
      <div className={s.card}>
        <h3>Assignment request history</h3>
        <Records
          headers={[
            "Round / type",
            "Coordinator",
            "Status",
            "Requested / deadline (IST)",
            "Response (IST)",
            "Reason",
          ]}
          rows={(a.requests || []).map((x) => {
            const enriched = populated.find((y) => String(y.requestId) === String(x._id));
            return [
              `${x.assignmentRound ?? "—"} / ${label(x.assignmentType)}`,
              <Coordinator names={names} value={enriched?.coordinator || x.coordinatorId} />,
              <Badge value={x.status} />,
              <>
                {date(x.requestedAt)}
                <br />
                {date(x.responseDeadlineAt)}
              </>,
              date(x.respondedAt),
              x.rejectionReason || label(x.closureReason),
            ];
          })}
        />
      </div>
      <div className={s.card}>
        <h3>Reassignment</h3>
        {r ? (
          <div className={s.grid}>
            <Field name="Status">
              <Badge value={r.status} />
            </Field>
            <Field name="Previous coordinator">
              <Coordinator names={names} value={r.previousCoordinatorId} />
            </Field>
            <Field name="Replacement">
              <Coordinator names={names} value={r.replacementCoordinatorId} />
            </Field>
            <Field name="Request mode">{label(r.mode)}</Field>
            <Field name="Requested by">{actorLabel(r.requestedBy, r.requestedByRole, names)}</Field>
            <Field name="Requested at (IST)">{date(r.requestedAt)}</Field>
            <Field name="Reason">{r.reason}</Field>
            <Field name="Completed / failed at (IST)">{date(r.completedAt || r.failedAt)}</Field>
            <Field name="Failure reason">{r.failureReason}</Field>
          </div>
        ) : (
          <p className={s.sub}>No reassignment recorded.</p>
        )}
      </div>
      <div className={s.card}>
        <h3>Reschedule history</h3>
        {p && (
          <div className={s.notice}>
            Pending coordinator change: {date(p.requestedScheduledAt)} · {p.reason} (requested{" "}
            {date(p.requestedAt)}). Current appointment remains {date(b.scheduledAt)}.
          </div>
        )}
        <Records
          headers={[
            "Previous schedule (IST)",
            "New schedule (IST)",
            "Reason",
            "Actor",
            "Recorded (IST)",
          ]}
          rows={(b.rescheduleHistory || []).map((x) => [
            date(x.previousScheduledAt),
            date(x.newScheduledAt),
            x.reason,
            actorLabel(x.rescheduledBy, x.rescheduledByRole, names),
            date(x.rescheduledAt),
          ])}
        />
      </div>
      <div className={s.card}>
        <h3>Cancellation & payment expiry</h3>
        <div className={s.grid}>
          <Field name="Booking status">
            <Badge value={b.status} />
          </Field>
          <Field name="Checkout expires (IST)">
            {supplement?.isError ? "Unavailable" : date(b.paymentExpiresAt)}
          </Field>
          <Field name="Payment reconciliation">{label(b.payment?.reconciliationState)}</Field>
          <Field name="Payment failure reason">{b.payment?.failureReason}</Field>
          <Field name="Cancelled at (IST)">{date(c?.cancelledAt)}</Field>
          <Field name="Cancelled by">
            {c ? actorLabel(c.cancelledBy, c.cancelledByRole, names) : "—"}
          </Field>
          <Field name="Cancellation reason">{c?.reason}</Field>
          <Field name="Cancellation refund amount">
            {money(c?.refundAmount, b.payment?.currency)}
          </Field>
        </div>
      </div>
      <div className={s.card}>
        <h3>Settlement & refund summary</h3>
        <div className={s.grid}>
          <Field name="Payment status">
            <Badge value={b.payment?.status} />
          </Field>
          <Field name="Paid">{money(b.payment?.amountPaid, b.payment?.currency)}</Field>
          <Field name="Refunded">{money(b.payment?.refundAmount, b.payment?.currency)}</Field>
          <Field name="Settlement">
            <Badge value={st?.status} />
          </Field>
          <Field name="Recorded payable">{money(st?.payableAmount, b.payment?.currency)}</Field>
          <Field name="Reversed">{money(st?.reversedAmount, b.payment?.currency)}</Field>
          <Field name="Cumulative refund approved">
            {money(st?.refundApprovedAmount, b.payment?.currency)}
          </Field>
          <Field name="Settled at (IST)">{date(st?.settledAt)}</Field>
        </div>
      </div>
      <BookingActionPanel booking={b} supplement={supplement} refresh={refresh} />
    </div>
  );
}

function readPending(storageKey) {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) || "null");
  } catch {
    return null;
  }
}
function savePending(storageKey, value) {
  if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
  else sessionStorage.removeItem(storageKey);
}

export function BookingActionPanel({ booking: b, supplement, refresh, isReview = false }) {
  const { canAccess, access } = usePermission(),
    id = b.bookingId || b._id,
    queryClient = useQueryClient();
  const storageKey = `garunx-booking-operation:${access?.userId}:${id}`;
  const [pending, setPending] = useState(() => readPending(storageKey));
  const [selected, setSelected] = useState(null),
    [reason, setReason] = useState(""),
    [amount, setAmount] = useState(""),
    [schedule, setSchedule] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState("");
  const [rejected, setRejected] = useState(false);
  const lock = useRef(false);
  const history = useQuery({
    queryKey: ["bookingReviewHistory", id],
    queryFn: () => getReviewHistory(id),
    retry: false,
  });
  const historyValid =
    history.isSuccess && !history.isError && !history.isFetching && Array.isArray(history.data);
  const pendingFunds = historyValid && history.data.some((x) => x.status === "PENDING_FUNDS");
  // Exact-reference supplement is authoritative for review/expiry. Fail closed while loading or when unavailable.
  const fresh =
    supplement?.isSuccess && !supplement.isError && !supplement.isFetching && historyValid;
  const actions = pendingFunds
    ? []
    : isReview
      ? reviewActions(b, canAccess, fresh, pendingFunds)
      : bookingActions(b, canAccess, fresh);
  function choose(a) {
    setSelected(a);
    setReason("");
    setAmount("");
    setSchedule("");
    setConfirmed(false);
    setError("");
    setResult("");
  }
  async function send(retry = false) {
    if (lock.current) return;
    setError("");
    setResult("");
    setRejected(false);
    let request,
      persisted = false;
    try {
      if (retry) {
        if (!pending || pending.actor !== access?.userId)
          throw new Error("This retry belongs to a different administrator.");
        request = pending;
        if (
          !canAccess(request.kind === "review" ? "booking.status" : "booking.refund") ||
          (request.kind === "finance" && !canAccess("finance.refund_read"))
        )
          throw new Error("You no longer have permission for this action.");
      } else {
        if (!confirmed || !fresh || !actions.some((x) => x.code === selected?.code))
          throw new Error("Refresh the booking and confirm the action.");
        const payload = actionPayload(
          selected,
          reason,
          amount,
          schedule,
          b.lifecycleReview?.flaggedAt,
        );
        request = { actor: access?.userId, kind: selected.kind, payload, title: selected.title };
        if (["review", "finance", "refund"].includes(selected.kind)) {
          request.key = crypto.randomUUID();
          savePending(storageKey, request); // Do not submit if retry metadata cannot be stored.
          setPending(request);
        }
      }
      persisted = Boolean(request.key);
      lock.current = true;
      setBusy(true);
      const response = await submitBookingAction(id, request.kind, request.payload, request.key);
      if (response.status === "PENDING_FUNDS") {
        setResult(
          "Pending funds — coordinator earnings were not reversed. Retry the same operation when funds are available.",
        );
      } else {
        if (persisted) {
          savePending(storageKey, null);
          setPending(null);
        }
        setResult(
          request.kind === "refund"
            ? `Refund recorded. Reference: ${response.refundId || "see payment history"}.`
            : "Action accepted by the backend. Booking and history refreshed.",
        );
        setSelected(null);
        setConfirmed(false);
      }
    } catch (e) {
      const status = e.response?.status;
      // Even a 400 can occur after commitment (e.g. failed cache invalidation).
      // Preserve the original key; only permit explicitly clearing a rejected attempt
      // after the operator verifies actual records and no pending reversal exists.
      if (persisted && [400, 401, 403, 404, 409, 422].includes(status)) setRejected(true);
      setError(bookingError(e));
    } finally {
      if (lock.current) {
        await Promise.allSettled([
          queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
          refresh(),
          history.refetch(),
          queryClient.invalidateQueries({ queryKey: ["bookingReview"] }),
          queryClient.invalidateQueries({ queryKey: ["bookings"] }),
          queryClient.invalidateQueries({ queryKey: ["bookingInvoice", id] }),
          queryClient.invalidateQueries({ queryKey: ["admin-refunds"] }),
          queryClient.invalidateQueries({ queryKey: ["admin-booking-payments"] }),
        ]);
        lock.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <>
      {isReview && (
        <div className={s.card}>
          <h3>Review status</h3>
          {supplement?.isError ? (
            <ErrorBox error={supplement.error} retry={supplement.refetch} />
          ) : supplement?.isFetching ? (
            <p className={s.sub}>Checking current review flag…</p>
          ) : (
            <div className={s.grid}>
              <Field name="Attention flag">
                <Badge
                  value={b.lifecycleReview?.flaggedAt ? "REVIEW_REQUIRED" : "NO_ACTIVE_REVIEW"}
                  warning={Boolean(b.lifecycleReview?.flaggedAt)}
                />
              </Field>
              <Field name="Reason">{label(b.lifecycleReview?.reason)}</Field>
              <Field name="Flagged at (IST)">{date(b.lifecycleReview?.flaggedAt)}</Field>
            </div>
          )}
          <Link
            className={s.btn}
            style={{ marginTop: 14, width: "fit-content" }}
            to="/bookings/review"
          >
            View booking review queue
          </Link>
        </div>
      )}
      <div className={s.card}>
        <h3>{isReview ? "Review & financial resolution" : "Booking actions"}</h3>
        {supplement?.isError && !isReview && (
          <ErrorBox error={supplement.error} retry={supplement.refetch} />
        )}
        {history.isError && <ErrorBox error={history.error} retry={history.refetch} />}
        {!fresh && !supplement?.isError && !history.isError && (
          <p className={s.sub}>Checking latest booking data and resolution history…</p>
        )}
        {pendingFunds && !pending && (
          <div className={s.notice}>
            A settlement reversal is pending funds. The original administrator must retry it using
            the original idempotency key. No new actions are enabled.
          </div>
        )}
        {pending && (
          <div className={s.notice}>
            <strong>Unconfirmed operation: {pending.title}</strong>
            <p>
              Retry the exact original request if needed. The original idempotency key is retained
              for this browser tab; do not start a different operation before reconciliation.
            </p>
            <button
              className={s.btn}
              disabled={busy || pending.actor !== access?.userId}
              onClick={() => send(true)}
            >
              Retry original operation
            </button>
            {rejected && fresh && !pendingFunds && (
              <button
                className={s.btn}
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Only clear this attempt if you independently verified the payment and resolution history and confirmed it did not take effect. Continue?",
                    )
                  ) {
                    savePending(storageKey, null);
                    setPending(null);
                    setSelected(null);
                    setRejected(false);
                  }
                }}
              >
                Clear rejected attempt
              </button>
            )}
          </div>
        )}
        {error && (
          <div className={s.error} role="alert">
            {error}
          </div>
        )}
        {result && (
          <div className={pending ? s.notice : s.success} role="status">
            {result}
          </div>
        )}
        {!pending && fresh && !actions.length && !pendingFunds && (
          <p className={s.sub}>No permitted actions for this booking’s current state.</p>
        )}
        {!pending && !selected && (
          <div className={s.actionGrid}>
            {actions.map((a) => (
              <div className={s.action} key={a.code}>
                <strong>{a.title}</strong>
                <p>{a.hint}</p>
                <button className={s.btn} onClick={() => choose(a)}>
                  Select action
                </button>
              </div>
            ))}
          </div>
        )}
        {!pending && selected && (
          <form
            className={s.form}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <strong>{selected.title}</strong>
            <p className={s.sub}>{selected.hint}</p>
            <label className={s.field}>
              <span>Reason (required)</span>
              <textarea
                required
                maxLength={500}
                rows={3}
                className={s.input}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            {selected.min !== undefined && (
              <label className={s.field}>
                <span>
                  Amount (INR) · {money(selected.min)} – {money(selected.max)}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min={selected.min}
                  max={selected.max}
                  required
                  className={s.input}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
            )}
            {selected.schedule && (
              <label className={s.field}>
                <span>New schedule (IST)</span>
                <input
                  type="datetime-local"
                  required
                  className={s.input}
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                />
              </label>
            )}
            <label className={s.check}>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              I confirm this change for booking {b.bookingReference}.
            </label>
            <div className={s.actions}>
              <button
                type="submit"
                className={
                  ["CANCELLED", "TERMINATE", "REFUND", "REVERSE_SETTLEMENT"].includes(selected.code)
                    ? s.danger
                    : s.primary
                }
                disabled={busy || !confirmed || !fresh}
              >
                Confirm action
              </button>
              <button
                type="button"
                className={s.btn}
                disabled={busy}
                onClick={() => setSelected(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
      {isReview && (
        <div className={s.card}>
          <div className={s.header}>
            <h3>Resolution history</h3>
            <button className={s.btn} onClick={() => history.refetch()}>
              Refresh history
            </button>
          </div>
          {history.isLoading ? (
            <p className={s.sub}>Loading history…</p>
          ) : history.isError ? (
            <ErrorBox error={history.error} retry={history.refetch} />
          ) : (
            <Records
              headers={[
                "Action",
                "Status",
                "Reason",
                "Amount / schedule",
                "Actor",
                "Created / resolved (IST)",
              ]}
              rows={(Array.isArray(history.data) ? history.data : []).map((x) => [
                label(x.action),
                <Badge value={x.status} warning={x.status === "PENDING_FUNDS"} />,
                x.reason,
                x.amount !== undefined ? money(x.amount) : date(x.scheduledAt),
                idOf(x.actorId),
                <>
                  {date(x.createdAt)}
                  <br />
                  {date(x.resolvedAt)}
                </>,
              ])}
            />
          )}
        </div>
      )}
    </>
  );
}

export function BookingInvoice({ booking: b }) {
  const id = b.bookingId || b._id;
  const q = useQuery({
    queryKey: ["bookingInvoice", id],
    queryFn: () => getBookingInvoice(id),
    enabled: paid(b),
    retry: false,
  });
  if (!paid(b))
    return <div className={s.card}>Invoice becomes available after successful payment.</div>;
  if (q.isLoading) return <div className={s.card}>Loading invoice…</div>;
  if (q.isError) return <ErrorBox error={q.error} retry={q.refetch} />;
  const i = q.data || {},
    p = i.pricing || {},
    cu = i.payment?.currency;
  const items = (i.items || [])
    .flatMap((entry) =>
      entry.entryType === "SERVICE"
        ? [entry.serviceConfiguration]
        : [
            ...(entry.packageConfiguration?.selectedServices || []),
            ...(entry.packageConfiguration?.addonServices || []),
          ],
    )
    .filter(Boolean);
  const download = () => {
    const blob = new Blob([JSON.stringify(i, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoice-${String(i.bookingReference || id).replace(/[^a-z0-9_-]/gi, "_")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className={s.page}>
      <div className={s.card}>
        <div className={s.header}>
          <h2>Booking invoice · {i.bookingReference}</h2>
          <button className={s.btn} onClick={download}>
            Download invoice data (JSON)
          </button>
        </div>
        <div className={s.grid}>
          <Field name="Customer">{i.customer?.name}</Field>
          <Field name="Email">{i.customer?.email}</Field>
          <Field name="Phone">{i.customer?.phone}</Field>
          <Field name="Address">{i.customer?.address}</Field>
          <Field name="Booked (IST)">{date(i.bookedAt)}</Field>
          <Field name="Payment status">
            <Badge value={i.payment?.status} />
          </Field>
          <Field name="Payment reference">{i.payment?.providerPaymentId}</Field>
        </div>
      </div>
      <div className={s.card}>
        <h3>Invoice items</h3>
        <Records
          headers={["Service", "Amount before discount", "Discount", "Final amount"]}
          rows={items.map((x) => [
            x.serviceSnapshot?.name || x.serviceId,
            money(x.pricing?.priceBeforeDiscount, cu),
            money(x.pricing?.discountAmount, cu),
            money(x.pricing?.finalAmount, cu),
          ])}
        />
      </div>
      <div className={s.card}>
        <h3>Invoice totals</h3>
        <div className={s.grid}>
          {[
            ["Subtotal", p.subtotal],
            ["Discount", p.discountAmount],
            ["Tax", p.taxSummary?.totalTax],
            ["Grand total", p.grandTotal],
            ["Paid", i.payment?.amountPaid],
            ["Refunded", i.payment?.refundAmount],
          ].map(([k, v]) => (
            <Field key={k} name={k}>
              {money(v, cu)}
            </Field>
          ))}
        </div>
      </div>
    </div>
  );
}
