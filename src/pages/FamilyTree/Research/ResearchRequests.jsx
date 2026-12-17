import React, { useState, useMemo } from "react";
import { Eye, Filter, X, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchFamilyResearchRequests } from "../../../services/familyResearchServices";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import styles from "../users.module.css";
import listStyles from "../../../styles/listing.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { formatStatus, formatDate, formatAmount, getEntityId } from "./researchUtils";

const PAGE_LIMIT = 17;

const RESEARCH_STATUSES = [
    { label: "All", value: "" },
    { label: "Pending Payment", value: "PENDING_PAYMENT" },
    { label: "In Progress", value: "IN_PROGRESS" },
    { label: "Completed", value: "COMPLETED" },
    { label: "Cancelled", value: "CANCELLED" },
];

const PAYMENT_STATUSES = [
    { label: "All Payment Statuses", value: "" },
    { label: "Pending", value: "PENDING" },
    { label: "Paid", value: "PAID" },
    { label: "Failed", value: "FAILED" },
    { label: "Refund Pending", value: "REFUND_PENDING" },
    { label: "Refunded", value: "REFUNDED" },
    { label: "Refund Failed", value: "REFUND_FAILED" },
];

const INITIAL_FILTERS = {
    paymentStatus: "",
};

const ResearchRequests = () => {
    const navigate = useNavigate();

    // --- UI States ---
    const [page, setPage] = useState(1);
    const [activeStatus, setActiveStatus] = useState("");
    const [showFilters, setShowFilters] = useState(false);
    const [tempFilters, setTempFilters] = useState({ ...INITIAL_FILTERS });
    const [appliedFilters, setAppliedFilters] = useState({ ...INITIAL_FILTERS });

    // --- API Fetch ---
    const {
        data: apiResponse,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ["familyResearchRequests", page, activeStatus, appliedFilters,],
        queryFn: async () => {
            const requestPage = (requestedPage) =>
                fetchFamilyResearchRequests({
                    page: requestedPage,
                    limit: PAGE_LIMIT,
                    status: activeStatus || undefined,
                    paymentStatus: appliedFilters.paymentStatus || undefined,
                });
            const result = await requestPage(page);
            const lastPage = Math.max(result?.data?.pagination?.totalPages ?? 1, 1);
            return page > lastPage ? requestPage(lastPage) : result;
        },

        retry: false,
    });

    const requests = apiResponse?.data?.requests || [];
    const pagination = apiResponse?.data?.pagination;
    const totalPages = Math.max(pagination?.totalPages ?? 1, 1);
    const pageToShow = Math.min(page, totalPages);

    // --- Filter Handlers ---
    const handleApplyFilters = () => {
        setAppliedFilters({ ...tempFilters });
        setPage(1);
        setShowFilters(false);
    };

    const handleResetFilters = () => {
        setTempFilters({ ...INITIAL_FILTERS });
        setAppliedFilters({ ...INITIAL_FILTERS });
        setPage(1);
        setShowFilters(false);
    };

    const handleStatusChange = (status) => {
        setActiveStatus(status);
        setPage(1);
    };

    // --- Table Columns ---
    const columns = useMemo(
        () => [
            {
                header: "Customer",
                key: "customerId",
                render: (row) => (
                    <span
                        role="link" tabIndex={0}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.click(); }}
                        className={styles.clickableName}
                        onClick={() => {
                            const id = getEntityId(row.requestId) || getEntityId(row);

                            if (id) {
                                navigate(`/family-tree/research-requests/${id}`);
                            }
                        }}
                    >
                        {row.customerId?.fullName || "—"}
                    </span>
                ),
            },
            {
                header: "Related Member",
                key: "relatedToMemberId",
                render: (row) => row.relatedToMemberId?.fullName || "—",
            },
            {
                header: "Relationship",
                key: "relationshipToMember",
                render: (row) => formatStatus(row.relationshipToMember),
            },
            {
                header: "Amount",
                key: "amount",
                render: (row) => formatAmount(row.amount, row.currency),
            },
            {
                header: "Research Status",
                key: "status",
                render: (row) => (<span>{formatStatus(row.status)}</span>),
            },
            {
                header: "Payment Status",
                key: "paymentStatus",
                render: (row) => (
                    <span className={styles.statusActive}>
                        {formatStatus(row.payment?.status)}
                    </span>
                ),
            },
            {
                header: "Created On",
                key: "createdAt",
                render: (row) => formatDate(row.createdAt),
            },
            {
                header: "Actions",
                render: (row) => (
                    <div className={commonStyles.actionBtns}>
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="View Research Request"
                            aria-label="View Research Request"
                            disabled={!(getEntityId(row.requestId) || getEntityId(row))}
                            onClick={() => {
                                const id = getEntityId(row.requestId) || getEntityId(row);
                                if (id) {
                                    navigate(`/family-tree/research-requests/${id}`);
                                }
                            }}
                        >
                            <Eye size={16} />
                        </button>
                    </div>
                ),
            },
        ],
        [navigate],
    );

    return (
        <div className={`${commonStyles.pageContainer} ${listStyles.page}`}>
            {isLoading && (
                <Loader
                    fullPage={true}
                    text="Loading Research Requests..."
                />
            )}

            {/* --- Page Header --- */}
            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>
                    Research Requests
                </h1>

                <div className={`${commonStyles.actions} ${listStyles.actions}`}>
                    {/* --- Filter Section --- */}
                    <div className={`${commonStyles.relative} ${listStyles.popupAnchor}`}>
                        <button
                            type="button"
                            className={commonStyles.secondaryBtn}
                            onClick={() => {
                                setTempFilters({ ...appliedFilters });
                                setShowFilters(!showFilters);
                            }}
                        >
                            <Filter size={14} />
                            Filter
                        </button>

                        {showFilters && (
                            <>
                                <div
                                    className={commonStyles.invisibleOverlay}
                                    onClick={() => setShowFilters(false)}
                                />

                                <div className={`${commonStyles.filterPopup} ${listStyles.filterPopup}`}>
                                    <div className={commonStyles.popupHeader}>
                                        <span>Filter Research Requests</span>

                                        <button type="button" className={listStyles.closeButton} aria-label="Close filters" onClick={() => setShowFilters(false)}><X size={14} /></button>
                                    </div>

                                    <div
                                        className={commonStyles.popupBody}
                                    >
                                        <div
                                            className={commonStyles.inputBox}
                                        >
                                            <label htmlFor="paymentStatus">
                                                Payment Status
                                            </label>

                                            <select
                                                id="paymentStatus"
                                                value={tempFilters.paymentStatus}
                                                onChange={(e) =>
                                                    setTempFilters((previous) => ({
                                                        ...previous,
                                                        paymentStatus: e.target.value,
                                                    }))
                                                }
                                            >
                                                {PAYMENT_STATUSES.map(
                                                    (status) => (
                                                        <option
                                                            key={status.value}
                                                            value={status.value}
                                                        >
                                                            {status.label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>
                                    </div>

                                    <div
                                        className={`${commonStyles.popupFooter} ${listStyles.filterFooter}`}
                                    >
                                        <button
                                            type="button"
                                            className={commonStyles.resetBtn}
                                            onClick={handleResetFilters}
                                        >
                                            Reset
                                        </button>

                                        <button
                                            type="button"
                                            className={commonStyles.applyBtn}
                                            onClick={handleApplyFilters}
                                        >
                                            Apply
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* --- Refresh Button --- */}
                    <button
                        type="button"
                        className={commonStyles.secondaryBtn}
                        onClick={() => refetch()}
                        disabled={isFetching}
                    >
                        <RefreshCw
                            size={14}
                            className={isFetching ? commonStyles.spin : ""}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {/* --- Research Status Tabs --- */}
            <div className={commonStyles.tabs}>
                {RESEARCH_STATUSES.map((status) => (
                    <button
                        type="button"
                        key={status.value}
                        aria-pressed={activeStatus === status.value}
                        className={activeStatus === status.value ? commonStyles.tabActive : commonStyles.tab}
                        onClick={() => handleStatusChange(status.value)}
                    >
                        {status.label}
                    </button>
                ))}
            </div>

            {/* --- Research Requests Table --- */}
            <div className={`${commonStyles.card} ${listStyles.card}`}>
                {isError ? (
                    <div className={listStyles.errorState} role="alert">
                        <p>
                            {error?.response?.data?.message || error?.message || "Failed to load research requests"}
                        </p>

                        <button
                            type="button"
                            className={commonStyles.secondaryBtn}
                            onClick={() => refetch()}
                            disabled={isFetching}
                        >
                            Retry
                        </button>
                    </div>
                ) : (
                    <>
                        <div className={listStyles.tableScroll}>
                            <Table
                                columns={columns}
                                data={requests}
                                loading={isLoading}
                            />
                        </div>

                        <div className={listStyles.paginationShell}>
                            <Pagination
                                currentPage={pageToShow}
                                totalPages={totalPages}
                                totalItems={pagination?.totalRequests ?? 0}
                                onPageChange={setPage}
                                itemName="research requests"
                            />
                        </div>
                    </>
                )}
            </div>
        </div >
    );
};

export default ResearchRequests;
