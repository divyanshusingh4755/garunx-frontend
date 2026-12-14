import React, { useState, useMemo } from "react";
import { Eye, RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchFamilyTreeMembers, } from "../../../../services/familyTreeServices";
import Table from "../../../../components/UI/Table/Table";
import Pagination from "../../../../components/UI/Pagination/Pagination";
import FamilyTreeTabState from "./FamilyTreeTabState";
import { formatDate, formatStatus, getEntityId, } from "../../Research/researchUtils";
import commonStyles from "../../../../styles/manageLayout.module.css";

const PAGE_LIMIT = 10;

const FamilyTreeMembers = ({ treeOwnerId, onViewMember, }) => {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [lifeStatus, setLifeStatus] = useState("ALL");

    const query = useQuery({
        queryKey: ["familyTreeMembers", treeOwnerId, page, appliedSearch, lifeStatus],
        queryFn: () => fetchFamilyTreeMembers(treeOwnerId, {
            page,
            limit: PAGE_LIMIT,
            search: appliedSearch || undefined,
            lifeStatus: lifeStatus === "ALL" ? undefined : lifeStatus,
        }),

        enabled: Boolean(treeOwnerId),
        retry: false,
    });

    const members = query.data?.familyMembers || [];
    const pagination = query.data?.pagination;

    const handleSearch = (event) => {
        event.preventDefault();
        setAppliedSearch(search.trim());
        setPage(1);
    };

    const columns = useMemo(() => [
        {
            header: "Full Name",
            key: "fullName",
            render: (row) => (
                <span
                    className={commonStyles.clickableName}
                    role="link"
                    tabIndex={0}
                    onClick={() => {
                        const id = getEntityId(row);
                        if (id) onViewMember(id);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            const id = getEntityId(row);
                            if (id) onViewMember(id);
                        }
                    }}
                >
                    {row.fullName || "—"}
                </span>
            ),
        },
        {
            header: "Relationship",
            key: "relation",
            render: (row) => formatStatus(row.relation),
        },
        {
            header: "Gender",
            key: "gender",
            render: (row) => formatStatus(row.gender),
        },
        {
            header: "Date of Birth",
            key: "dob",
            render: (row) => formatDate(row.dob),
        },
        {
            header: "Life Status",
            key: "lifeStatus",
            render: (row) => formatStatus(row.lifeStatus),
        },
        {
            header: "Father",
            key: "fatherId",
            render: (row) => row.fatherId?.fullName || "—",
        },
        {
            header: "Mother",
            key: "motherId",
            render: (row) => row.motherId?.fullName || "—",
        },
        {
            header: "Created On",
            key: "createdAt",
            render: (row) => formatDate(row.createdAt),
        },
        {
            header: "Actions",
            render: (row) => {
                const memberId = getEntityId(row);

                return (
                    <div className={commonStyles.actionBtns}>
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="View Member in Family Tree"
                            aria-label="View Member in Family Tree"
                            disabled={!memberId}
                            onClick={() => onViewMember(memberId)}
                        >
                            <Eye size={16} />
                        </button>
                    </div>
                );
            },
        },
    ], [onViewMember]);

    return (
        <>
            <div className={commonStyles.actions}>
                <form
                    className={commonStyles.searchContainer}
                    onSubmit={handleSearch}
                >
                    <input
                        type="text"
                        placeholder="Search Members..."
                        aria-label="Search family members"
                        className={commonStyles.searchInput}
                        maxLength={120}
                        value={search}
                        onChange={(event) => {
                            const value = event.target.value;
                            setSearch(value);
                            if (!value.trim()) {
                                setAppliedSearch("");
                                setPage(1);
                            }
                        }}
                    />
                </form>

                <select
                    className="gx-select"
                    aria-label="Filter by life status"
                    value={lifeStatus}
                    onChange={(event) => {
                        setLifeStatus(event.target.value);
                        setPage(1);
                    }}
                >
                    <option value="ALL">
                        All Life Statuses
                    </option>

                    <option value="ALIVE">
                        Alive
                    </option>

                    <option value="DECEASED">
                        Deceased
                    </option>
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
                loadingText="Loading Family Members..."
            >
                <div className={commonStyles.card}>
                    <div className={commonStyles.responsiveTable}>
                        <Table
                            columns={columns}
                            data={members}
                            loading={query.isFetching}
                        />
                    </div>
                </div>

                <Pagination
                    currentPage={page}
                    totalPages={Math.max(pagination?.totalPages ?? 1, 1)}
                    totalItems={pagination?.totalMembers ?? 0}
                    onPageChange={setPage}
                    itemName="family members"
                />
            </FamilyTreeTabState>
        </>
    );
};

export default FamilyTreeMembers;
