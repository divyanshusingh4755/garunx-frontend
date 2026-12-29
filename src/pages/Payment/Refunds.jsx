import { paymentApiError } from "./paymentApiError";
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import axios from "../../api/axiosInstance";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import detail from "./withdrawalDetail.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";
import useListingSelection from "../../components/UI/Table/useListingSelection";

const money = v => typeof v === "number" ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(v) : "—";
const date = v => v ? new Date(v).toLocaleString("en-IN") : "—";
const fetchData = async (url, params) => (await axios.get(url, { params, timeout: 30000 })).data;
const ErrorBox = ({ q }) => <div className={listing.errorState}>{paymentApiError(q.error)}<button className={common.secondaryBtn} onClick={() => q.refetch()}>Retry</button></div>;
const col = (header, key, render) => ({ header, key, render, ...(key === "selection" ? { width: "40px" } : key === "actions" ? { width: "90px" } : { minWidth: ["ownerId", "userId", "coordinator", "reference", "refundId"].includes(key) ? "150px" : "105px" }) });
const source = r =>
    r.refundId?.startsWith("AUTO-EXP-")
        ? "Automatic"
        : r.refundId?.startsWith("REF-")
            ? "Manual"
            : "Unknown";
const url = r => `/payments/refunds/${encodeURIComponent(r.refund.refundId)}`;
const booking = r => <Link className={listing.userLink} to={`/booking/${r.bookingId}?tab=payment`}>{r.bookingReference || r.bookingId}</Link>;
const customer = r => r.userId ? <Link className={listing.userLink} to={`/users/${r.userId}`}>{r.customerName || r.userId}</Link> : r.customerName || "—";
const getRefundId = row => {
    const refundId = row?.refund?.refundId;

    return typeof refundId === "string" &&
        refundId.length > 0
        ? refundId
        : null;
};
export default function Refunds() {

    const [page, setPage] = useState(1);

    const [kind, setKind] = useState("");

    const [status, setStatus] = useState("");


    const {
        search: term,
        debouncedSearch: search,
        setSearch: setTerm,
        submitSearch,
    } = useDebouncedSearch({
        delay: 400,

        onSearch: () => {
            setPage(1);
        },
    });


    const q = useQuery({
        retry: false,

        queryKey: [
            "admin-refunds",
            page,
            search,
            kind,
            status,
        ],

        queryFn: () =>
            fetchData(
                "/booking/admin/refunds",
                {
                    page,

                    limit: 17,

                    searchTerm:
                        search || undefined,

                    source:
                        kind || undefined,

                    paymentStatus:
                        status || undefined,
                }
            ),
    });


    const rows = q.data?.data || [];


    const selection = useListingSelection(
        rows,

        JSON.stringify([
            page,
            search,
            kind,
            status,
        ]),

        q.isLoading ||
        q.isFetching ||
        q.isError,

        getRefundId
    );


    const reset = () => {
        setPage(1);
    };


    const columns = [
        selection.column,

        col(
            "Refund ID",
            "refundId",
            r => (
                <Link
                    className={listing.userLink}
                    to={url(r)}
                >
                    {r.refund.refundId}
                </Link>
            )
        ),

        col(
            "Booking",
            "booking",
            booking
        ),

        col(
            "Customer",
            "customer",
            customer
        ),

        col(
            "Amount",
            "amount",
            r => money(r.refund.amount)
        ),

        col(
            "Source",
            "source",
            r => source(r.refund)
        ),

        col(
            "Destination",
            "destination",
            r => r.refund.destination
        ),

        col(
            "Booking payment status",
            "status",
            r => r.paymentStatus
        ),

        col(
            "Refunded on",
            "date",
            r => date(r.refund.refundedAt)
        ),

        col(
            "Actions",
            "actions",
            r => (
                <Link
                    className={listing.userLink}
                    to={url(r)}
                    aria-label="View details"
                    title="View details"
                >
                    <Eye size={16} />
                </Link>
            )
        ),
    ];


    const handleExport = async () => {
        await selection.runExport(
            "/booking/admin/refunds/export",

            "refundIds",

            "booking-refunds"
        );
    };


    return (
        <main
            className={`${common.pageContainer} ${listing.page} ${detail.listPage}`}
        >
            <div className={common.header}>

                <h1 className={common.title}>
                    Refunds
                </h1>

                <div
                    className={`${common.actions} ${listing.actions}`}
                >

                    <SearchInput
                        value={term}
                        onChange={setTerm}
                        onSearch={submitSearch}
                        ariaLabel="Search refunds"
                        maxLength={100}
                        className={listing.search}
                    />

                    <select
                        className={common.searchInput}
                        aria-label="Refund source"
                        value={kind}
                        onChange={e => {
                            setKind(e.target.value);
                            reset();
                        }}
                    >
                        <option value="">
                            All sources
                        </option>

                        <option value="AUTOMATIC">
                            Automatic
                        </option>

                        <option value="MANUAL">
                            Manual
                        </option>
                    </select>

                    <select
                        className={common.searchInput}
                        aria-label="Booking payment status"
                        value={status}
                        onChange={e => {
                            setStatus(e.target.value);
                            reset();
                        }}
                    >
                        <option value="">
                            All payment statuses
                        </option>

                        <option value="PARTIAL_REFUND">
                            Partial refund
                        </option>

                        <option value="REFUNDED">
                            Refunded
                        </option>
                    </select>

                    <PermissionGuard
                        capabilities={[
                            "finance.refund_read",
                            "finance.refund_export"
                        ]}
                        match="ALL"
                    >
                        <button
                            type="button"
                            className={common.secondaryBtn}
                            disabled={selection.disabled}
                            title={selection.title}
                            onClick={handleExport}
                        >
                            <Download size={14} />

                            {selection.label}
                        </button>
                    </PermissionGuard>

                </div>
            </div>

            <div
                className={`${common.card} ${listing.card}`}
            >
                {q.isError ? (
                    <ErrorBox q={q} />
                ) : (
                    <div
                        className={`${listing.tableScroll} ${listing.selectionTable}`}
                    >
                        <Table
                            columns={columns}
                            data={rows}
                            loading={q.isLoading}
                        />
                    </div>
                )}

                <div
                    className={listing.paginationShell}
                >
                    <Pagination
                        currentPage={page}
                        totalPages={
                            q.data?.totalPages || 1
                        }
                        totalItems={
                            q.data?.total || 0
                        }
                        onPageChange={setPage}
                        itemName="refunds"
                    />
                </div>
            </div>
        </main>
    );
}

const Section = ({ title, fields }) => <section className={detail.section}><h2>{title}</h2><div className={detail.grid}>{fields.map(([label, value]) => <div className={detail.field} key={label}><span>{label}</span><div>{value ?? "—"}</div></div>)}</div></section>;
export function RefundDetail() {
    const { id } = useParams(); const q = useQuery({ retry: false, queryKey: ["admin-refund", id], queryFn: () => fetchData(`/booking/admin/refunds/${encodeURIComponent(id)}`) }); const r = q.data?.data;
    return <main className={detail.page}><Link className={listing.userLink} to="/payments/refunds">Back to Refunds</Link><h1>Refund Details</h1>{q.isError ? <ErrorBox q={q} /> : q.isLoading ? <p>Loading refund…</p> : r ? <><Section title="Refund Information" fields={[["Refund ID", r.refund.refundId], ["Amount", money(r.refund.amount)], ["Source", source(r.refund)], ["Destination", r.refund.destination], ["Refunded on", date(r.refund.refundedAt)], ["Initiator ID", r.refund.refundedBy || (source(r.refund) === "Automatic" ? "System" : "Not recorded")], ["Reason", r.refund.reason]]} /><Section title="Related Booking and Payment" fields={[["Booking", booking(r)], ["Customer", customer(r)], ["Current booking payment status", r.paymentStatus], ["Amount paid", money(r.amountPaid)], ["Cumulative refunded amount", money(r.totalRefunded)], ["Current net received", typeof r.amountPaid === "number" && typeof r.totalRefunded === "number" ? money(Math.round((r.amountPaid - r.totalRefunded) * 100) / 100) : "—"]]} /><Section title="Wallet Credit Verification" fields={[["Ledger match", r.ledgerMatches ? "Matched" : "Needs review"], ["Transaction", r.refund.walletTransactionId ? <Link className={listing.userLink} to={`/payments/transactions/${r.refund.walletTransactionId}`}>{r.refund.walletTransactionId}</Link> : "Not recorded"], ["Wallet", r.transaction?.walletId ? <Link className={listing.userLink} to={`/payments/wallets/${r.transaction.walletId}`}>{r.transaction.walletId}</Link> : "—"], ["Ledger amount", money(r.transaction?.amount)], ["Available before", money(r.transaction?.balanceBefore)], ["Available after", money(r.transaction?.balanceAfter)], ["Ledger direction", r.transaction?.direction], ["Ledger date", date(r.transaction?.createdAt)]]} /></> : <p>Refund not available.</p>}</main>;
}
