import React, { useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import axios from "../../api/axiosInstance";
import { paymentApiError } from "./paymentApiError";
import detail from "./withdrawalDetail.module.css";
import styles from "./financeOverview.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const categories = {
  wallets: "Wallet balances",
  withdrawals: "Withdrawal settlements",
  refunds: "Booking refunds",
  bookings: "Booking earnings and refunds",
  ledger: "Unlinked ledger entries",
  duplicates: "Duplicate keys",
};
const labels = {
  expectedBalance: "Expected balance",
  actualBalance: "Actual balance",
  expectedReserved: "Expected reserved",
  reservedBalance: "Actual reserved",
  ledgerCredits: "Ledger credits",
  lifetimeCredits: "Lifetime credits",
  ledgerDebits: "Ledger debits",
  lifetimeDebits: "Lifetime debits",
  amount: "Recorded amount",
  ledgerAmount: "Ledger amount",
  amountPaid: "Amount paid",
  refundTotal: "Refund event total",
  recordedRefundTotal: "Recorded refund total",
  payableAmount: "Coordinator payable",
};
const money = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
const path = (category, r) =>
  ({
    wallets: `/payments/wallets/${r._id}`,
    withdrawals: `/payments/withdrawals/${r._id}`,
    refunds: r.refundId ? `/payments/refunds/${encodeURIComponent(r.refundId)}` : null,
    bookings: `/booking/${r._id}`,
    ledger: `/payments/transactions/${r._id}`,
    duplicates: r.transactionId ? `/payments/transactions/${r.transactionId}` : null,
  })[category];
export default function FinanceReconciliation() {
  const [category, setCategory] = useState("wallets");

  const [page, setPage] = useState(1);

  const PAGE_LIMIT = 17;

  const {
    search,
    debouncedSearch: appliedSearch,
    setSearch,
    submitSearch,
  } = useDebouncedSearch({
    delay: 400,

    onSearch: () => {
      setPage(1);
    },
  });

  const q = useQuery({
    queryKey: ["finance-reconciliation", category, page, appliedSearch],

    retry: false,

    queryFn: async () =>
      (
        await axios.get("/booking/admin/finance-reconciliation", {
          params: {
            category,

            page,

            limit: PAGE_LIMIT,

            searchTerm: appliedSearch || undefined,
          },

          timeout: 30000,
        })
      ).data,
  });

  const data = q.data;

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_LIMIT));

  return (
    <section className={detail.section}>
      <h2>Detailed financial reconciliation</h2>
      <p>
        All-time internal record checks, independent of the reporting period. Results are read-only
        and may change during concurrent updates.
      </p>
      <div className={styles.reconciliationToolbar}>
        <SearchInput
          value={search}
          onChange={setSearch}
          onSearch={submitSearch}
          ariaLabel="Search reconciliation records"
          maxLength={100}
        />
        <select
          aria-label="Reconciliation category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          {Object.entries(categories).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" disabled={q.isFetching} onClick={() => q.refetch()}>
          Refresh
        </button>
      </div>
      {q.isError ? (
        <p role="alert">{paymentApiError(q.error)}</p>
      ) : q.isLoading ? (
        <p role="status">Checking financial records…</p>
      ) : data ? (
        <>
          <p>
            {data.total}{" "}
            {appliedSearch
              ? "matching discrepant records."
              : "discrepant records in this category."}{" "}
            {data.total === 0
              ? appliedSearch
                ? "No discrepancies match your search."
                : "No discrepancies detected by this check."
              : "Review the linked records before making any correction."}
          </p>
          <div className={detail.scroll}>
            <table data-admin-table>
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Discrepancy</th>
                  <th>Financial evidence</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((r, i) => (
                  <tr key={`${r._id}-${r.refundId || i}`}>
                    <td>
                      {path(category, r) ? (
                        <Link to={path(category, r)}>
                          {r.refundId || r.bookingReference || r._id}
                        </Link>
                      ) : (
                        String(r._id ?? "Missing key")
                      )}
                    </td>
                    <td>
                      {r.issues.map((x) => (
                        <div key={x}>{x.replaceAll("_", " ")}</div>
                      ))}
                    </td>
                    <td>
                      {Object.entries(labels)
                        .filter(([k]) => typeof r[k] === "number")
                        .map(([k, label]) => (
                          <div key={k}>
                            {label}: {money(r[k])}
                          </div>
                        ))}
                      {typeof r.entryCount === "number" && (
                        <div>Settlement entries: {r.entryCount}</div>
                      )}
                      {typeof r.count === "number" && <div>Duplicate entries: {r.count}</div>}
                      {[
                        ["expectedBalance", "actualBalance"],
                        ["expectedReserved", "reservedBalance"],
                        ["ledgerCredits", "lifetimeCredits"],
                        ["ledgerDebits", "lifetimeDebits"],
                        ["amount", "ledgerAmount"],
                        ["payableAmount", "ledgerAmount"],
                        ["refundTotal", "recordedRefundTotal"],
                      ]
                        .filter(
                          ([a, b]) =>
                            typeof r[a] === "number" &&
                            typeof r[b] === "number" &&
                            Math.abs(r[a] - r[b]) > 0.005,
                        )
                        .map(([a, b]) => (
                          <div key={a}>
                            {labels[a]} less {labels[b]}: {money(r[a] - r[b])}
                          </div>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.reconciliationToolbar}>
            <button
              type="button"
              disabled={page <= 1 || q.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>

            <span>
              Page {Math.min(page, totalPages)}
              {" / "}
              {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages || q.isFetching}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
