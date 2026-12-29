import { paymentApiError } from "./paymentApiError";
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import axios from "../../api/axiosInstance";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import PermissionGuard from "../../components/RBAC/PermissionGuard";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import detail from "./withdrawalDetail.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const money = v => typeof v === "number" ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(v) : "—";
const date = v => v ? new Date(v).toLocaleString("en-IN") : "—";
const idOf = v => typeof v === "string" ? v : v?._id;
const owner = w => idOf(w.ownerId) ? <Link className={listing.userLink} to={`/${w.ownerRole === "COORDINATOR" ? "coordinators" : "users"}/${idOf(w.ownerId)}`}>{w.ownerId?.fullName || idOf(w.ownerId)}</Link> : "Unavailable";
const fetchData = async (url, params) => (await axios.get(url, { params, timeout: 30000 })).data;
const ErrorBox = ({ q }) => <div className={listing.errorState}>{paymentApiError(q.error)}<button className={common.secondaryBtn} onClick={() => q.refetch()}>Retry</button></div>;
const col = (header, key, render) => ({ header, key, render, ...(key === "selection" ? { width: "40px" } : key === "actions" ? { width: "90px" } : { minWidth: ["ownerId", "userId", "coordinator", "reference", "refundId"].includes(key) ? "150px" : "105px" }) });
const Section = ({ title, fields, children }) => <section className={detail.section}><h2>{title}</h2>{fields && <div className={detail.grid}>{fields.map(([k, v]) => <div className={detail.field} key={k}><span>{k}</span><div>{v ?? "—"}</div></div>)}</div>}{children}</section>;

const types = ["BOOKING_REFUND", "FAMILY_RESEARCH_REFUND", "COORDINATOR_EARNING", "WITHDRAWAL", "WITHDRAWAL_REVERSAL", "ADMIN_CREDIT", "ADMIN_DEBIT"];
const related = t => <>{t.bookingId && <Link className={listing.userLink} to={`/booking/${idOf(t.bookingId)}`}>Booking: {idOf(t.bookingId)}</Link>}{t.withdrawalRequestId && <Link className={listing.userLink} to={`/payments/withdrawals/${idOf(t.withdrawalRequestId)}`}>Withdrawal: {idOf(t.withdrawalRequestId)}</Link>}{t.familyResearchRequestId && <span>Research: {idOf(t.familyResearchRequestId)}</span>}{!t.bookingId && !t.withdrawalRequestId && !t.familyResearchRequestId && "—"}</>;

export default function WalletTransactions() {

    const [page, setPage] = useState(1);

    const [role, setRole] = useState("");

    const [type, setType] = useState("");

    const [direction, setDirection] =
        useState("");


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
            "admin-ledger",
            page,
            role,
            type,
            direction,
            search,
        ],

        queryFn: () =>
            fetchData(
                "/wallet/admin/transactions",
                {
                    page,

                    limit: 17,

                    ownerRole:
                        role || undefined,

                    type:
                        type || undefined,

                    direction:
                        direction || undefined,

                    searchTerm:
                        search || undefined,
                }
            ),
    });


    const rows = q.data?.data || [];


    const selection = useListingSelection(
        rows,

        JSON.stringify([
            page,
            role,
            type,
            direction,
            search,
        ]),

        q.isLoading ||
        q.isFetching ||
        q.isError
    );


    const reset = () => {
        setPage(1);
    };


    const columns = [
        selection.column,

        col(
            "Owner",
            "ownerId",
            owner
        ),

        col(
            "User type",
            "ownerRole"
        ),

        col(
            "Type",
            "type"
        ),

        col(
            "Direction",
            "direction"
        ),

        col(
            "Amount",
            "amount",
            t => money(t.amount)
        ),

        col(
            "Date",
            "createdAt",
            t => date(t.createdAt)
        ),

        col(
            "Reference",
            "reference"
        ),

        col(
            "Actions",
            "actions",
            t => (
                <Link
                    className={listing.userLink}
                    to={`/payments/transactions/${t._id}`}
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
            "/wallet/admin/transactions/export",

            "transactionIds",

            "wallet-transactions"
        );
    };


    const select = (
        label,
        value,
        set,
        options
    ) => (
        <select
            className={common.searchInput}
            aria-label={label}
            value={value}
            onChange={e => {
                set(e.target.value);
                reset();
            }}
        >
            <option value="">
                {label}
            </option>

            {options.map(v => (
                <option
                    key={v}
                    value={v}
                >
                    {v.replaceAll("_", " ")}
                </option>
            ))}
        </select>
    );


    return (
        <main
            className={`${common.pageContainer} ${listing.page} ${detail.listPage}`}
        >
            <div className={common.header}>

                <h1 className={common.title}>
                    Wallet Transactions
                </h1>

                <div
                    className={`${common.actions} ${listing.actions}`}
                >

                    <SearchInput
                        value={term}
                        onChange={setTerm}
                        onSearch={submitSearch}
                        ariaLabel="Search wallet transactions"
                        maxLength={100}
                        className={listing.search}
                    />

                    {select(
                        "All user types",
                        role,
                        setRole,
                        [
                            "USER",
                            "COORDINATOR",
                        ]
                    )}

                    {select(
                        "All transaction types",
                        type,
                        setType,
                        types
                    )}

                    {select(
                        "All directions",
                        direction,
                        setDirection,
                        [
                            "CREDIT",
                            "DEBIT",
                        ]
                    )}

                    <PermissionGuard
                        capabilities={["finance.ledger_read", "finance.ledger_export"]}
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
                        itemName="transactions"
                    />
                </div>
            </div>
        </main>
    );
}

export function WalletTransactionDetail() {
    const { id } = useParams(); const q = useQuery({ retry: false, queryKey: ["admin-ledger-detail", id], queryFn: () => fetchData(`/wallet/admin/transactions/${id}`) }); const t = q.data?.data;
    return <main className={detail.page}><Link className={listing.userLink} to="/payments/transactions">← Wallet Transactions</Link><h1>Transaction Details</h1>{q.isError ? <ErrorBox q={q} /> : !t ? <p>Loading transaction…</p> : <><Section title="Transaction Information" fields={[["Transaction ID", t._id], ["Owner", owner(t)], ["User type", t.ownerRole], ["Type", t.type], ["Direction", t.direction], ["Amount", money(t.amount)], ["Created", date(t.createdAt)], ["Reference", t.reference], ["Description", t.description], ["Recorded by (ID)", idOf(t.createdBy)]]} /><Section title="Wallet Balance History" fields={[["Wallet", <Link className={listing.userLink} to={`/payments/wallets/${idOf(t.walletId)}`}>{idOf(t.walletId)}</Link>], ["Available before", money(t.balanceBefore)], ["Available after", money(t.balanceAfter)]]}><p>These are recorded available balances, not total held funds. A withdrawal settled from reserved funds may leave available balance unchanged.</p></Section><Section title="Related Financial Records" fields={[["Related records", related(t)]]} /></>}</main>;
}
