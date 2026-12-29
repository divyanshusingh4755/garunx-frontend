import React, {
    useState,
    useMemo,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Eye, RefreshCw } from "lucide-react";
import { fetchFamilyResearchRequests } from "../../../../services/familyResearchServices";
import Table from "../../../../components/UI/Table/Table";
import Pagination from "../../../../components/UI/Pagination/Pagination";
import FamilyTreeTabState from "./FamilyTreeTabState";
import { formatDate, formatStatus, formatAmount, getEntityId } from "../../Research/researchUtils";
import commonStyles from "../../../../styles/manageLayout.module.css";
import SearchInput from "../../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../../hooks/useDebouncedSearch";

const PAGE_LIMIT = 17;

const RESEARCH_STATUSES = [
    {
        label: "All",
        value: "ALL",
    },
    {
        label: "Pending Payment",
        value: "PENDING_PAYMENT",
    },
    {
        label: "In Progress",
        value: "IN_PROGRESS",
    },
    {
        label: "Completed",
        value: "COMPLETED",
    },
    {
        label: "Cancelled",
        value: "CANCELLED",
    },
];

const FamilyTreeResearch = ({ treeOwnerId, onViewMember }) => {
    const navigate = useNavigate();

    const [page, setPage] = useState(1);

    const [status, setStatus] = useState("ALL");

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

    const requestParams = {
        treeOwnerId,

        page,

        limit: PAGE_LIMIT,

        status:
            status === "ALL"
                ? undefined
                : status,

        searchTerm:
            appliedSearch || undefined,
    };

    const query = useQuery({
        queryKey: [
            "familyResearchRequests",
            "familyTree",
            treeOwnerId,
            page,
            status,
            appliedSearch,
        ],

        queryFn: () =>
            fetchFamilyResearchRequests(requestParams),

        enabled: Boolean(treeOwnerId),

        retry: false,
    });

    const requests =
        query.data?.data?.requests || [];

    const pagination =
        query.data?.data?.pagination;

    const totalPages = Math.max(
        pagination?.totalPages ?? 1,
        1
    );

    const pageToShow = Math.min(
        page,
        totalPages
    );


    const columns = useMemo(() => [
        {
            header: "Customer",
            key: "customerId",
            render: (row) => row.customerId?.fullName || "—",
        },
        {
            header: "Related Member",
            key: "relatedToMemberId",
            render: (row) => {
                const memberId = getEntityId(row.relatedToMemberId);
                const memberName = row.relatedToMemberId?.fullName || "—";

                if (!memberId || row.relatedToMemberId?.isDeleted) {
                    return memberName;
                }

                return (
                    <span
                        className={commonStyles.clickableName}
                        role="link"
                        tabIndex={0}
                        onClick={() => onViewMember(memberId)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                onViewMember(memberId);
                            }
                        }}
                    >
                        {memberName}
                    </span>
                );
            },
        },
        {
            header: "Requested Relationship",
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
            render: (row) => formatStatus(row.status),
        },
        {
            header: "Payment Status",
            key: "paymentStatus",
            render: (row) => formatStatus(row.payment?.status),
        },
        {
            header: "Created On",
            key: "createdAt",
            render: (row) => formatDate(row.createdAt),
        },
        {
            header: "Actions",
            render: (row) => {
                const requestId = row.requestId || getEntityId(row);
                return (
                    <div className={commonStyles.actionBtns}>
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="View Research Request"
                            aria-label="View Research Request"
                            disabled={!requestId}
                            onClick={() => navigate(`/family-tree/research-requests/${requestId}`)
                            }
                        >
                            <Eye size={16} />
                        </button>
                    </div>
                );
            },
        },
    ], [navigate, onViewMember]);

    return (
        <>
            <div className={commonStyles.actions}>
                <SearchInput
                    value={search}
                    onChange={setSearch}
                    onSearch={submitSearch}
                    ariaLabel="Search family tree research"
                    maxLength={120}
                />

                <select
                    className="gx-select"
                    aria-label="Filter research status"
                    value={status}
                    onChange={(event) => {
                        setStatus(event.target.value);
                        setPage(1);
                    }}
                >
                    {RESEARCH_STATUSES.map((item) => (
                        <option
                            key={item.value}
                            value={item.value}
                        >
                            {item.label}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    className={commonStyles.secondaryBtn}
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                >
                    <RefreshCw
                        size={16}
                        className={query.isFetching ? commonStyles.spin : ""}
                    />

                    Refresh
                </button>
            </div>

            <FamilyTreeTabState
                query={query}
                loadingText="Loading Research Requests..."
            >
                <div className={commonStyles.card}>
                    <div className={commonStyles.responsiveTable}>
                        <Table
                            columns={columns}
                            data={requests}
                            loading={query.isFetching}
                        />
                    </div>
                </div>

                <Pagination
                    currentPage={pageToShow}
                    totalPages={totalPages}
                    totalItems={pagination?.totalRequests ?? 0}
                    onPageChange={setPage}
                    itemName="research requests"
                />
            </FamilyTreeTabState>
        </>
    );
};

export default FamilyTreeResearch;
