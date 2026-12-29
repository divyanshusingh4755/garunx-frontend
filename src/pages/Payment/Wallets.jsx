import { paymentApiError } from "./paymentApiError";
import React, {
    useState,
} from "react";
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
const idOf = v => typeof v === "string" ? v : v?._id;
const owner = w => idOf(w.ownerId) ? <Link className={listing.userLink} to={`/${w.ownerRole === "COORDINATOR" ? "coordinators" : "users"}/${idOf(w.ownerId)}`}>{w.ownerId?.fullName || idOf(w.ownerId)}</Link> : "Unavailable";
const fetchData = async (url, params) => (await axios.get(url, { params, timeout: 30000 })).data;
const ErrorBox = ({ q }) => <div className={listing.errorState}>{paymentApiError(q.error)}<button className={common.secondaryBtn} onClick={() => q.refetch()}>Retry</button></div>;
const col = (header, key, render) => ({ header, key, render, ...(key === "selection" ? { width: "40px" } : key === "actions" ? { width: "90px" } : { minWidth: ["ownerId", "userId", "coordinator", "reference", "refundId"].includes(key) ? "150px" : "105px" }) });
export default function Wallets() {

    const [page, setPage] = useState(1);

    const [role, setRole] = useState("");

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
            "admin-wallets",
            page,
            role,
            status,
            search,
        ],

        queryFn: () =>
            fetchData("/wallet/admin", {
                page,

                limit: 17,

                ownerRole:
                    role || undefined,

                isActive:
                    status || undefined,

                searchTerm:
                    search || undefined,
            }),
    });


    const rows = q.data?.data || [];


    const selection = useListingSelection(
        rows,

        JSON.stringify([
            page,
            role,
            status,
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
            "Available",
            "availableBalance",
            w => money(w.availableBalance)
        ),

        col(
            "Reserved",
            "reservedBalance",
            w => money(w.reservedBalance)
        ),

        col(
            "Lifetime credits",
            "lifetimeCredits",
            w => money(w.lifetimeCredits)
        ),

        col(
            "Lifetime debits",
            "lifetimeDebits",
            w => money(w.lifetimeDebits)
        ),

        col(
            "Status",
            "isActive",
            w =>
                w.isActive
                    ? "Active"
                    : "Inactive"
        ),

        col(
            "Actions",
            "actions",
            w => (
                <Link
                    className={listing.userLink}
                    to={`/payments/wallets/${w._id}`}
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
            "/wallet/admin/export",

            "walletIds",

            "wallets"
        );
    };


    return (
        <main
            className={`${common.pageContainer} ${listing.page} ${detail.listPage}`}
        >
            <div className={common.header}>

                <h1 className={common.title}>
                    Wallets
                </h1>

                <div
                    className={`${common.actions} ${listing.actions}`}
                >

                    <SearchInput
                        value={term}
                        onChange={setTerm}
                        onSearch={submitSearch}
                        ariaLabel="Search wallets"
                        maxLength={100}
                        className={listing.search}
                    />

                    <select
                        className={common.searchInput}
                        aria-label="User type"
                        value={role}
                        onChange={e => {
                            setRole(e.target.value);
                            reset();
                        }}
                    >
                        <option value="">
                            All user types
                        </option>

                        <option value="USER">
                            Customer
                        </option>

                        <option value="COORDINATOR">
                            Coordinator
                        </option>
                    </select>

                    <select
                        className={common.searchInput}
                        aria-label="Wallet status"
                        value={status}
                        onChange={e => {
                            setStatus(e.target.value);
                            reset();
                        }}
                    >
                        <option value="">
                            All statuses
                        </option>

                        <option value="true">
                            Active
                        </option>

                        <option value="false">
                            Inactive
                        </option>
                    </select>

                    <PermissionGuard
                        capabilities={[
                            "finance.wallet_read",
                            "finance.wallet_export",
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
                        itemName="wallets"
                    />
                </div>
            </div>
        </main>
    );
}

const Section = ({ title, fields, children }) => <section className={detail.section}><h2>{title}</h2>{fields && <div className={detail.grid}>{fields.map(([k, v]) => <div className={detail.field} key={k}><span>{k}</span><div>{v ?? "—"}</div></div>)}</div>}{children}</section>;

export function WalletDetail() {
    const { id } = useParams();

    return (
        <WalletDetailContent
            key={id}
            id={id}
        />
    );
}

function WalletDetailContent({ id }) {
    const [tab, setTab] =
        useState("transactions");

    const [page, setPage] =
        useState(1);

    const PAGE_LIMIT = 17;

    const {
        search,
        debouncedSearch: appliedSearch,
        setSearch,
        submitSearch,
        clearSearch,
    } = useDebouncedSearch({
        delay: 400,

        onSearch: () => {
            setPage(1);
        },
    });

    const q = useQuery({
        retry: false,

        queryKey: [
            "admin-wallet",
            id,
        ],

        queryFn: () =>
            fetchData(
                `/wallet/admin/${id}`
            ),

        enabled: Boolean(id),
    });

    const history = useQuery({
        retry: false,

        queryKey: [
            "admin-wallet-history",
            id,
            tab,
            page,
            appliedSearch,
        ],

        queryFn: () =>
            fetchData(
                `/wallet/admin/${id}/${tab}`,
                {
                    page,

                    limit: PAGE_LIMIT,

                    searchTerm:
                        appliedSearch ||
                        undefined,
                }
            ),

        enabled: Boolean(id),
    });

    const totalPages = Math.max(
        1,
        history.data?.totalPages ?? 1
    );


    const handleHistoryTabChange = (
        nextTab
    ) => {
        clearSearch();

        setTab(nextTab);

        setPage(1);
    };

    const w = q.data?.data;
    const related = t => <>{idOf(t.bookingId) && <Link className={listing.userLink} to={`/booking/${idOf(t.bookingId)}`}>{t.bookingId?.bookingReference || idOf(t.bookingId)}</Link>}{idOf(t.withdrawalRequestId) && <Link className={listing.userLink} to={`/payments/withdrawals/${idOf(t.withdrawalRequestId)}`}>{idOf(t.withdrawalRequestId)}</Link>}{t.familyResearchRequestId && <span>Research: {idOf(t.familyResearchRequestId)}</span>}{!t.bookingId && !t.withdrawalRequestId && !t.familyResearchRequestId && "—"}</>;
    const tx = [col("Date", "createdAt", t => date(t.createdAt)), col("Type", "type"), col("Direction", "direction"), col("Amount", "amount", t => money(t.amount)), col("Available before", "balanceBefore", t => money(t.balanceBefore)), col("Available after", "balanceAfter", t => money(t.balanceAfter)), col("Related record", "related", related), col("Reference", "reference"), col("Description", "description")];
    const wd = [col("Withdrawal ID", "_id", t => <Link className={listing.userLink} to={`/payments/withdrawals/${t._id}`}>{t._id}</Link>), col("Amount", "amount", t => money(t.amount)), col("Status", "status"), col("Requested", "requestedAt", t => date(t.requestedAt)), col("Paid on", "paidAt", t => date(t.paidAt)), col("Reference", "paymentReference")];
    return <main className={detail.page}><Link className={listing.userLink} to="/payments/wallets">← Wallets</Link><h1>Wallet Details</h1>{q.isError ? <ErrorBox q={q} /> : !w ? <p>Loading wallet…</p> : <><Section title="Wallet Information" fields={[["Wallet ID", w._id], ["Owner", owner(w)], ["User type", w.ownerRole], ["Currency", w.currency], ["Status", w.isActive ? "Active" : "Inactive"], ["Created", date(w.createdAt)], ["Last updated", date(w.updatedAt)]]} /><Section title="Current Wallet Balances" fields={[["Available balance", money(w.availableBalance)], ["Reserved balance", money(w.reservedBalance)], ["Lifetime credits", money(w.lifetimeCredits)], ["Lifetime debits", money(w.lifetimeDebits)], ["Total held", money(w.availableBalance + w.reservedBalance)]]}><p>Reserved funds are not available for another withdrawal. Balances are current, not historical snapshots.</p></Section><Section title="Financial History">
        <div
            className={`${common.actions} ${listing.actions}`}
            style={{
                justifyContent: "flex-start",
                padding: 12,
                flexWrap: "wrap",
            }}
        >
            {["transactions", "withdrawals"].map(t => (
                <button
                    key={t}
                    type="button"
                    className={common.secondaryBtn}
                    aria-pressed={tab === t}
                    disabled={tab === t}
                    onClick={() =>
                        handleHistoryTabChange(t)
                    }
                >
                    {t === "transactions"
                        ? "Wallet Transactions"
                        : "Withdrawal Requests"}
                </button>
            ))}

            <SearchInput
                value={search}
                onChange={setSearch}
                onSearch={submitSearch}
                ariaLabel={
                    tab === "transactions"
                        ? "Search wallet transaction history"
                        : "Search wallet withdrawal history"
                }
                maxLength={100}
                className={listing.search}
            />
        </div>

        {history.isError ? (
            <ErrorBox q={history} />
        ) : (
            <>
                <div className={listing.tableScroll}>
                    <Table
                        columns={
                            tab === "transactions"
                                ? tx
                                : wd
                        }
                        data={history.data?.data || []}
                        loading={
                            history.isLoading ||
                            history.isFetching
                        }
                    />
                </div>

                <div className={listing.paginationShell}>
                    <Pagination
                        currentPage={Math.min(
                            page,
                            totalPages
                        )}
                        totalPages={totalPages}
                        totalItems={
                            history.data?.total || 0
                        }
                        onPageChange={setPage}
                        itemName={tab}
                    />
                </div>
            </>
        )}
    </Section>
    </>
    }
    </main>;
}
