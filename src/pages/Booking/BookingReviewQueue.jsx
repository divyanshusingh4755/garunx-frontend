import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getBookingReview } from "../../services/bookingServices";
import { Badge, ErrorBox } from "./BookingOperations";
import { date, label, idOf, money } from "./bookingRules.mjs";
import s from "./bookingOperations.module.css";
export default function BookingReviewQueue() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["bookingReview", page],
    queryFn: () => getBookingReview(page, 20),
    retry: false,
  });
  const data = q.data,
    total = data?.total ?? 0,
    pages = Math.max(1, Math.ceil(total / 20));
  return (
    <div className={s.page}>
      <div className={s.header}>
        <div>
          <h1>Booking review</h1>
          <p className={s.sub}>
            Bookings flagged by the backend for support review and resolution.
          </p>
        </div>
        <div className={s.actions}>
          <Link className={s.btn} to="/bookings">
            All bookings
          </Link>
          <button className={s.btn} disabled={q.isFetching} onClick={() => q.refetch()}>
            Refresh
          </button>
        </div>
      </div>
      <div className={s.card}>
        <div className={s.header}>
          <h2>Needs attention{q.isSuccess ? ` · ${total}` : ""}</h2>
        </div>
        {q.isLoading ? (
          <p className={s.sub}>Loading review queue…</p>
        ) : q.isError ? (
          <ErrorBox error={q.error} retry={q.refetch} />
        ) : !Array.isArray(data?.items) ? (
          <div className={s.error}>Invalid review list response.</div>
        ) : !data.items.length ? (
          <div className={s.empty}>No flagged bookings on this page.</div>
        ) : (
          <div className={s.tableWrap}>
            <table data-admin-table className={s.table}>
              <thead>
                <tr>
                  {[
                    "Booking",
                    "Attention reason",
                    "Status",
                    "Scheduled (IST)",
                    "Coordinator",
                    "Payment / settlement",
                    "Action",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((b) => (
                  <tr key={b._id || b.bookingId}>
                    <td>
                      <strong>{b.bookingReference}</strong>
                      <div className={s.sub}>Flagged {date(b.lifecycleReview?.flaggedAt)}</div>
                    </td>
                    <td>
                      <Badge value={b.lifecycleReview?.reason} warning />
                    </td>
                    <td>
                      <Badge value={b.status} />
                    </td>
                    <td>{date(b.scheduledAt)}</td>
                    <td>{idOf(b.assignment?.assignedCoordinatorId) || "—"}</td>
                    <td>
                      {label(b.payment?.status)} · {money(b.payment?.amountPaid)}
                      <div className={s.sub}>{label(b.coordinatorSettlement?.status)}</div>
                    </td>
                    <td>
                      <Link className={s.btn} to={`/booking/${b._id || b.bookingId}?tab=review`}>
                        Review booking
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {q.isSuccess && (
          <div className={s.header} style={{ marginTop: 15 }}>
            <span className={s.sub}>
              Page {page} of {pages} · {total} flagged bookings
            </span>
            <div className={s.actions}>
              <button
                className={s.btn}
                disabled={page <= 1 || q.isFetching}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                className={s.btn}
                disabled={page >= pages || q.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
