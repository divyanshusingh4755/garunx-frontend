import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, RefreshCw } from "lucide-react";

import {
    fetchFamilyTreeLinkedUsers,
} from "../../../../services/familyTreeServices";

import Table from "../../../../components/UI/Table/Table";

import SearchInput from "../../../../components/UI/SearchInput/SearchInput";

import useDebouncedSearch from "../../../../hooks/useDebouncedSearch";

import FamilyTreeTabState from "./FamilyTreeTabState";

import {
    formatStatus,
} from "../../Research/researchUtils";

import commonStyles from "../../../../styles/manageLayout.module.css";

import listing from "../../../../styles/listing.module.css";

const FamilyTreeLinkedUsers = ({
    treeOwnerId,
    onViewMember,
}) => {
    // Shared search functionality.
    const {
        search,
        debouncedSearch: appliedSearch,
        setSearch,
        submitSearch,
    } = useDebouncedSearch({
        delay: 400,
    });

    // Fetch the complete authorized linked-user dataset.
    const query = useQuery({
        queryKey: [
            "familyTreeLinkedUsers",
            treeOwnerId,
        ],

        queryFn: () =>
            fetchFamilyTreeLinkedUsers(
                treeOwnerId
            ),

        enabled: Boolean(treeOwnerId),

        retry: false,
    });

    const users = useMemo(
        () => query.data?.data?.users || [],
        [query.data]
    );

    const totalUsers =
        query.data?.data?.totalUsers ??
        users.length;

    // Search locally within the selected family tree.
    const filteredUsers = useMemo(() => {
        const term = appliedSearch
            .trim()
            .toLowerCase();

        if (!term) {
            return users;
        }

        return users.filter(row => {
            const searchableValues = [
                row.fullName,
                row.email,
                row.phoneNumber,
                row.userReference,
                row.userId,
                row.memberId,
                row.accessType,
                formatStatus(row.accessType),
                row.relation,
                formatStatus(row.relation),

                typeof row.isActive === "boolean"
                    ? row.isActive
                        ? "Active"
                        : "Inactive"
                    : "",
            ];

            return searchableValues.some(
                value =>
                    String(value ?? "")
                        .toLowerCase()
                        .includes(term)
            );
        });
    }, [
        users,
        appliedSearch,
    ]);

    const columns = useMemo(
        () => [
            {
                header: "Full Name",
                key: "fullName",

                render: row =>
                    row.fullName || "—",
            },

            {
                header: "Email",
                key: "email",

                render: row =>
                    row.email || "—",
            },

            {
                header: "Phone",
                key: "phoneNumber",

                render: row =>
                    row.phoneNumber || "—",
            },

            {
                header: "Access Type",
                key: "accessType",

                render: row =>
                    formatStatus(
                        row.accessType
                    ),
            },

            {
                header: "Relationship",
                key: "relation",

                render: row =>
                    formatStatus(
                        row.relation
                    ),
            },

            {
                header: "Account Status",
                key: "isActive",

                render: row =>
                    typeof row.isActive === "boolean"
                        ? row.isActive
                            ? "Active"
                            : "Inactive"
                        : "—",
            },

            {
                header: "Actions",

                render: row => (
                    <div
                        className={
                            commonStyles.actionBtns
                        }
                    >
                        <button
                            type="button"

                            className={
                                commonStyles.viewBtn
                            }

                            title="View Linked Family Member"

                            aria-label="View Linked Family Member"

                            disabled={!row.memberId}

                            onClick={() =>
                                onViewMember(
                                    row.memberId
                                )
                            }
                        >
                            <Eye size={16} />
                        </button>
                    </div>
                ),
            },
        ],

        [onViewMember]
    );

    return (
        <>
            <div className={commonStyles.header}>
                <h3>
                    Registered Users (
                    {appliedSearch
                        ? `${filteredUsers.length} of ${totalUsers}`
                        : totalUsers}
                    )
                </h3>

                <div
                    className={
                        commonStyles.actions
                    }
                >
                    <SearchInput
                        value={search}

                        onChange={setSearch}

                        onSearch={submitSearch}

                        ariaLabel="Search linked family tree users"

                        maxLength={120}

                        className={listing.search}
                    />

                    <button
                        type="button"

                        className={
                            commonStyles.secondaryBtn
                        }

                        disabled={
                            query.isFetching
                        }

                        onClick={() =>
                            query.refetch()
                        }
                    >
                        <RefreshCw
                            size={16}

                            className={
                                query.isFetching
                                    ? commonStyles.spin
                                    : ""
                            }
                        />

                        Refresh
                    </button>
                </div>
            </div>

            <FamilyTreeTabState
                query={query}

                loadingText="Loading Linked Users..."
            >
                <div
                    className={
                        commonStyles.card
                    }
                >
                    <div
                        className={
                            commonStyles.responsiveTable
                        }
                    >
                        <Table
                            columns={columns}

                            data={filteredUsers}

                            loading={
                                query.isFetching
                            }
                        />
                    </div>
                </div>
            </FamilyTreeTabState>
        </>
    );
};

export default FamilyTreeLinkedUsers;