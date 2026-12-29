import { usePermission } from "../../../hooks/usePermission";
import React, {
    useState,
    useRef,
} from "react";
import { Eye, Wallet, RefreshCw, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { fetchFamilyResearchRequests, processFamilyResearchRefund } from "../../../services/familyResearchServices";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import { formatStatus, formatDate, formatAmount, getEntityId, getEntityName } from "./researchUtils";
import styles from "../users.module.css";
import listStyles from "../../../styles/listing.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";

const PAGE_LIMIT = 10;
const REFUND_STATUSES = [
    {
        label: "Pending Refunds",
        value: "REFUND_PENDING",
    },
    {
        label: "Refunded",
        value: "REFUNDED",
    },
    {
        label: "Failed Refunds",
        value: "REFUND_FAILED",
    },
];

const getRequestId = (request) => getEntityId(request.requestId) || getEntityId(request);
const isRefundEligible = (request) => request.status === "CANCELLED" && request.payment?.status === "REFUND_PENDING" && request.refund?.status === "PENDING";

const ResearchRefunds = () => {
    const { canAccess } = usePermission();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const submissionLock = useRef(false);

    // --- UI States ---
    const [page, setPage] = useState(1);
    const [activeStatus, setActiveStatus] = useState("REFUND_PENDING");
    const [processingRequestId, setProcessingRequestId] = useState(null);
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

    // --- Fetch Refund Requests ---
    const requestParams = {
        page,
        limit: PAGE_LIMIT,

        // Refunds must belong to cancelled requests.
        status: "CANCELLED",

        paymentStatus: activeStatus,

        searchTerm:
            appliedSearch || undefined,
    };

    const {
        data: apiResponse,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: [
            "familyResearchRefunds",
            page,
            activeStatus,
            appliedSearch,
        ],

        queryFn: () =>
            fetchFamilyResearchRequests(requestParams),

        retry: false,
    });

    const requests =
        apiResponse?.data?.requests || [];

    const pagination =
        apiResponse?.data?.pagination;

    const totalPages = Math.max(
        pagination?.totalPages ?? 1,
        1
    );

    const pageToShow = Math.min(
        page,
        totalPages
    );


    // --- Refresh Related Queries ---
    const refreshResearchQueries = async (requestId) => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["familyResearchRefunds"] }),
            queryClient.invalidateQueries({ queryKey: ["familyResearchRequests"] }),
            queryClient.invalidateQueries({ queryKey: ["familyResearchRequest", requestId,] }),
        ]);
    };

    // --- Process Refund Mutation ---
    const refundMutation = useMutation({
        mutationFn: (requestId) => processFamilyResearchRefund(requestId),
        retry: false,
        onSuccess: async (response, requestId) => {
            const result = response?.data;
            const refundConfirmed = response?.success === true && result?.status === "CANCELLED" && result?.paymentStatus === "REFUNDED" && result?.refund?.status === "SUCCESS" && Boolean(result?.refund?.walletTransactionId);
            if (!refundConfirmed) {
                toast.error("Refund completion could not be confirmed. Please verify the latest refund status.");
                await refreshResearchQueries(requestId);
                return;
            }

            toast.success(response.message || "Refund credited to customer wallet successfully");
            await refreshResearchQueries(requestId);
        },

        onError: async (error, requestId) => {
            toast.error(error?.response?.data?.message || error?.message || "Unable to confirm refund processing");

            // The server may have completed the refund even if the browser did not receive a response.
            await refreshResearchQueries(requestId);
        },

        onSettled: () => {
            submissionLock.current = false;
            setProcessingRequestId(null);
        },
    });

    // --- Status Tab Handler ---
    const handleStatusChange = (status) => {
        if (submissionLock.current) return;
        setActiveStatus(status);
        setPage(1);
    };

    // --- View Research Request ---
    const handleViewRequest = (request) => {
        const requestId = getRequestId(request);
        if (!requestId) {
            toast.error("Invalid research request ID");
            return;
        }

        navigate(`/family-tree/research-requests/${requestId}`);
    };

    // --- Process Refund Handler ---
    const handleProcessRefund = (request) => {
        if (!canAccess("family_research.refund")) return;
        if (submissionLock.current || refundMutation.isPending || isFetching) {
            return;
        }

        if (!isRefundEligible(request)) {
            toast.error("This research request is not eligible for refund processing");
            return;
        }

        const requestId = getRequestId(request);

        if (!/^[a-fA-F0-9]{24}$/.test(requestId || "")) {
            toast.error("Invalid research request ID");
            return;
        }

        const refundAmount = request.refund?.amount;
        if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount !== request.amount || request.currency !== "INR") {
            toast.error("Invalid research refund amount");
            return;
        }

        const customerName = getEntityName(request.customerId);
        const customerId = getEntityId(request.customerId);
        if (!customerId) {
            toast.error("Unable to identify the refund customer");
            return;
        }

        const confirmed = window.confirm(
            [
                "Confirm Research Refund",
                "",
                `Customer: ${customerName}`,
                `Customer ID: ${customerId}`,
                `Refund Amount: ${formatAmount(
                    refundAmount,
                    request.currency,
                )}`,
                `Refund ID: ${request.refund?.refundId || "—"}`,
                "",
                "The full refund amount will be credited to the customer's wallet.",
                "",
                "Do you want to continue?",
            ].join("\n"),
        );

        if (!confirmed) return;

        submissionLock.current = true;
        setProcessingRequestId(requestId);
        refundMutation.mutate(requestId);
    };

    // --- Table Columns ---
    const columns = [
        {
            header: "Customer",
            key: "customerId",
            render: (row) => (
                <span
                    className={styles.clickableName}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleViewRequest(row); } }}
                    onClick={() => handleViewRequest(row)}
                >
                    {getEntityName(row.customerId)}
                </span>
            ),
        },
        {
            header: "Related Member",
            key: "relatedToMemberId",
            render: (row) => getEntityName(row.relatedToMemberId),
        },
        {
            header: "Refund Amount",
            key: "amount",
            render: (row) => formatAmount(row.refund?.amount, row.currency),
        },
        {
            header: "Payment Status",
            key: "paymentStatus",
            render: (row) => (
                <span
                    className={styles.statusActive}
                >
                    {formatStatus(row.payment?.status)}
                </span>
            ),
        },
        {
            header: "Refund Status",
            key: "refundStatus",
            render: (row) => (
                <span
                    className={styles.statusActive}
                >
                    {formatStatus(row.refund?.status)}
                </span>
            ),
        },
        {
            header: "Refund Requested On",
            key: "initiatedAt",
            render: (row) => formatDate(row.refund?.initiatedAt),
        },
        {
            header: "Refunded On",
            key: "refundedAt",
            render: (row) => formatDate(row.refund?.refundedAt),
        },
        {
            header: "Actions",
            render: (row) => {
                const requestId = getRequestId(row);
                const isProcessing = refundMutation.isPending && processingRequestId === requestId;

                return (
                    <div
                        className={commonStyles.actionBtns}
                    >
                        {/* View Details */}
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="View Research Request"
                            aria-label="View Research Request"
                            onClick={() => handleViewRequest(row)}
                            disabled={!requestId || refundMutation.isPending}
                        >
                            <Eye size={16} />
                        </button>

                        {/* Process Pending Refund */}
                        {canAccess("family_research.refund") && isRefundEligible(row) && (
                            <button
                                type="button"
                                className={commonStyles.primaryBtn}
                                title="Process Wallet Refund"
                                onClick={() => handleProcessRefund(row)}
                                disabled={refundMutation.isPending || isFetching}
                            >
                                {isProcessing ? (
                                    <>
                                        <Loader2
                                            size={14}
                                            className={commonStyles.spin}
                                        />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <Wallet size={14} />
                                        Process Refund
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <div className={`${commonStyles.pageContainer} ${listStyles.page}`}>
            {/* --- Loading State --- */}
            {isLoading && (
                <Loader
                    fullPage={true}
                    text="Loading Research Refunds..."
                />
            )}

            {/* --- Page Header --- */}
            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>
                    Research Refunds
                </h1>

                <div className={`${commonStyles.actions} ${listStyles.actions}`}>
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        onSearch={submitSearch}
                        ariaLabel="Search research refunds"
                        maxLength={120}
                        disabled={refundMutation.isPending}
                        className={listStyles.search}
                    />
                    <button
                        type="button"
                        className={commonStyles.secondaryBtn}
                        onClick={() => refetch()}
                        disabled={isFetching || refundMutation.isPending}
                    >
                        <RefreshCw
                            size={14}
                            className={isFetching ? commonStyles.spin : ""}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {/* --- Refund Status Tabs --- */}
            <div className={commonStyles.tabs}>
                {REFUND_STATUSES.map((status) => (
                    <button
                        type="button"
                        key={status.value}
                        aria-pressed={activeStatus === status.value}
                        className={activeStatus === status.value ? commonStyles.tabActive : commonStyles.tab}
                        disabled={refundMutation.isPending}
                        onClick={() => handleStatusChange(status.value)}
                    >
                        {status.label}
                    </button>
                ))}
            </div>

            {/* --- Refund Requests Table --- */}
            <div className={`${commonStyles.card} ${listStyles.card}`}>
                {isError ? (
                    <div className={listStyles.errorState} role="alert">
                        <p>
                            {error?.response?.data?.message || error?.message || "Failed to load research refunds"}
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
                        <div
                            className={listStyles.tableScroll}
                        >
                            <Table
                                columns={columns}
                                data={requests}
                                loading={isLoading || isFetching}
                            />
                        </div>

                        <div className={listStyles.paginationShell}>
                            <Pagination
                                currentPage={pageToShow}
                                totalPages={totalPages}
                                totalItems={pagination?.totalRequests ?? 0}
                                onPageChange={(nextPage) => {
                                    if (!submissionLock.current) {
                                        setPage(nextPage);
                                    }
                                }}
                                itemName="refund requests"
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default ResearchRefunds;
