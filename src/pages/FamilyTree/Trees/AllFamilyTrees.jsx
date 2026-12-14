import React, { useState, useMemo } from "react";
import { Eye, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchAllFamilyTrees } from "../../../services/familyTreeServices";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import commonStyles from "../../../styles/manageLayout.module.css";

const PAGE_LIMIT = 10;
const TREE_TYPES = [
    {
        label: "All",
        value: "ALL",
    },
    {
        label: "Individual",
        value: "INDIVIDUAL",
    },
    {
        label: "Shared",
        value: "SHARED",
    },
];

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value?.$date || value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatTreeType = (value) => {
    switch (value) {
        case "INDIVIDUAL": return "Individual";
        case "SHARED": return "Shared";
        default: return "—";
    }
};

const getTreeOwnerId = (row) =>
    row.treeOwnerId?.$oid ||
    row.treeOwnerId ||
    row.owner?._id?.$oid ||
    row.owner?._id;

const AllFamilyTrees = () => {
    const navigate = useNavigate();
    const [page, setPage] = useState(1);
    const [activeTreeType, setActiveTreeType] = useState("ALL");
    const [quickSearch, setQuickSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const {
        data: apiResponse,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ["allFamilyTrees", page, activeTreeType, appliedSearch],
        queryFn: () => fetchAllFamilyTrees({
            page,
            limit: PAGE_LIMIT,
            treeType: activeTreeType === "ALL" ? undefined : activeTreeType,
            search: appliedSearch || undefined,
        }),
        retry: false,
    });

    const trees = apiResponse?.data?.trees || [];
    const pagination = apiResponse?.data?.pagination;

    // SEARCH HANDLERS
    const handleSearch = (event) => {
        event.preventDefault();
        setAppliedSearch(quickSearch.trim());
        setPage(1);
    };

    const handleClearSearch = () => {
        setQuickSearch("");
        setAppliedSearch("");
        setPage(1);
    };

    // TREE TYPE FILTER
    const handleTreeTypeChange = (treeType) => {
        setActiveTreeType(treeType);
        setPage(1);
    };

    // TABLE COLUMNS
    const columns = useMemo(() => [
        {
            header: "Tree Owner",
            key: "owner",
            render: (row) => {
                const ownerId = getTreeOwnerId(row);
                return ownerId ? (
                    <span
                        className={commonStyles.clickableName}
                        role="link"
                        tabIndex={0}
                        onClick={() => navigate(`/family-tree/trees/${ownerId}`)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                navigate(`/family-tree/trees/${ownerId}`);
                            }
                        }}
                    >
                        {row.owner?.fullName || "—"}
                    </span>
                ) : (row.owner?.fullName || "—");
            },
        },
        {
            header: "Email",
            key: "email",
            render: (row) => row.owner?.email || "—",
        },
        {
            header: "Phone",
            key: "phoneNumber",
            render: (row) => row.owner?.phoneNumber || "—",
        },
        {
            header: "Members",
            key: "totalMembers",
            render: (row) => row.totalMembers ?? 0,
        },
        {
            header: "Registered Users",
            key: "linkedUsersCount",
            render: (row) => row.linkedUsersCount ?? 0,
        },
        {
            header: "Tree Type",
            key: "treeType",
            render: (row) => formatTreeType(row.treeType),
        },
        {
            header: "Created On",
            key: "createdAt",
            render: (row) => formatDate(row.createdAt),
        },
        {
            header: "Actions",
            render: (row) => {
                const ownerId = getTreeOwnerId(row);
                return (
                    <div className={commonStyles.actionBtns}>
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="View Family Tree"
                            aria-label="View Family Tree"
                            disabled={!ownerId}
                            onClick={() => navigate(`/family-tree/trees/${ownerId}`)}
                        >
                            <Eye size={16} />
                        </button>
                    </div>
                );
            },
        },
    ], [navigate]);

    return (
        <div className={commonStyles.pageContainer}>
            {isLoading && (
                <Loader
                    fullPage={true}
                    text="Loading Family Trees..."
                />
            )}

            {/* Page Header */}
            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>
                    All Family Trees
                </h1>

                <div className={commonStyles.actions}>
                    {/* Quick Search */}
                    <form
                        className={commonStyles.searchContainer}
                        onSubmit={handleSearch}
                    >
                        <input
                            type="text"
                            placeholder="Quick Search..."
                            aria-label="Search family trees"
                            className={commonStyles.searchInput}
                            value={quickSearch}
                            maxLength={120}
                            onChange={(event) => {
                                const value = event.target.value;
                                setQuickSearch(value);
                                if (!value.trim()) {
                                    setAppliedSearch("");
                                    setPage(1);
                                }
                            }}
                        />
                    </form>

                    {/* Clear Search */}
                    {appliedSearch && (
                        <button
                            type="button"
                            className={commonStyles.secondaryBtn}
                            onClick={handleClearSearch}
                        >
                            Clear Search
                        </button>
                    )}

                    {/* Refresh */}
                    <button
                        type="button"
                        className={commonStyles.secondaryBtn}
                        disabled={isFetching}
                        onClick={() => refetch()}
                    >
                        <RefreshCw
                            size={16}
                            className={isFetching ? commonStyles.spin : ""}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Tree Type Tabs */}
            <div className={commonStyles.tabs}>
                {TREE_TYPES.map((type) => (
                    <button
                        type="button"
                        key={type.value}
                        className={`${commonStyles.tab}${activeTreeType === type.value ? commonStyles.tabActive : ""}`}
                        onClick={() => handleTreeTypeChange(type.value)}
                    >
                        {type.label}
                    </button>
                ))}
            </div>

            {/* Error State */}

            {isError ? (
                <div className="gx-form-card">
                    <p>
                        {error?.response?.data?.message || error?.message || "Unable to load family trees."}
                    </p>

                    <button
                        type="button"
                        className={commonStyles.secondaryBtn}
                        disabled={isFetching}
                        onClick={() => refetch()}
                    >
                        <RefreshCw size={16} />
                        Retry
                    </button>
                </div>
            ) : (
                <>
                    {/* Family Trees Table */}

                    <div className={commonStyles.card}>
                        <div className={commonStyles.responsiveTable}>
                            <Table
                                columns={columns}
                                data={trees}
                                loading={isFetching}
                            />
                        </div>
                    </div>

                    {/* Pagination */}

                    <Pagination
                        currentPage={page}
                        totalPages={Math.max(pagination?.totalPages ?? 1, 1)}
                        totalItems={pagination?.totalTrees ?? 0}
                        onPageChange={setPage}
                        itemName="family trees"
                    />
                </>
            )}
        </div>
    );
};

export default AllFamilyTrees;
