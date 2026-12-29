import { usePermission } from "../../../hooks/usePermission";
import listing from "../../../styles/listing.module.css";
import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, CheckCircle, XCircle } from "lucide-react";
import { fetchAdminApplications, decideAdminApplication } from "../../../services/authServices";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import { toast } from "react-hot-toast";
import Modal from "../../../components/UI/Modal/Modal";
import commonStyles from "../../../styles/manageLayout.module.css";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";

const PAGE_LIMIT = 17;

const APPLICATION_STATUSES = [
    {
        label: "Pending",
        value: "PENDING",
    },
    {
        label: "Approved",
        value: "APPROVED",
    },
    {
        label: "Rejected",
        value: "REJECTED",
    },
];

const formatDateTime = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const getEntityId = (entity) => {
    if (!entity) return "";

    if (typeof entity === "string") {
        return entity;
    }

    return (entity._id?.$oid || entity._id || entity.$oid || entity.id || "");
};

const STATUS_STYLES = {
    PENDING: {
        background: "#fff4df",
        color: "#a66b00",
    },

    APPROVED: {
        background: "#e6f8f1",
        color: "#00875a",
    },

    REJECTED: {
        background: "#fdecec",
        color: "#c0392b",
    },
};

const ApplicationStatus = ({ status }) => (
    <span
        style={{
            display: "inline-block",
            padding: "5px 10px",
            borderRadius: "6px",
            fontSize: "12px",
            fontWeight: 500,
            whiteSpace: "nowrap",
            ...(STATUS_STYLES[status] || { background: "#f4f6fa", color: "#64748b" }),
        }}
    >
        {status || "—"}
    </span>
);

const ManageAdminApplications = () => {
    const { canAccess } = usePermission();
    const canDecide = canAccess("admin.create");
    const [status, setStatus] = useState("PENDING");
    const [currentPage, setCurrentPage] = useState(1);
    const { search, debouncedSearch, setSearch, submitSearch, clearSearch } = useDebouncedSearch({
        delay: 400,
        onSearch: () => {
            setCurrentPage(1);
        },
    });
    const queryClient = useQueryClient();
    const [selectedApplication, setSelectedApplication] = useState(null);
    const [decision, setDecision] = useState(null);
    const [decisionError, setDecisionError] = useState("");

    const requestParams = {
        status,

        page: currentPage,

        limit: PAGE_LIMIT,

        searchTerm:
            debouncedSearch || undefined,
    };

    const {
        data: response,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: [
            "adminApplications",
            status,
            currentPage,
            debouncedSearch,
        ],

        queryFn: () =>
            fetchAdminApplications(requestParams),

        enabled: canDecide,

        retry: false,

        staleTime: 30 * 1000,
    });

    const decisionMutation = useMutation({
        mutationFn: ({ applicationId, decision }) => {
            if (!canDecide) throw new Error("Access denied");
            return decideAdminApplication(applicationId, decision);
        },
        retry: false,

        onSuccess: async (response, variables) => {
            setSelectedApplication(null);
            setDecision(null);
            setDecisionError("");

            if (variables.decision === "APPROVED") {
                toast.success("Application approved. Assign RBAC roles to the new administrator.");
            } else {
                toast.success(response?.message || "Application rejected successfully.");
            }

            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["adminApplications"] }),
                queryClient.invalidateQueries({ queryKey: ["admin_users"] }),
            ]);
        },

        onError: (error) => {
            setDecisionError(error?.message || "Unable to process application.");
        },
    });

    // Records returned by the backend for the current page.
    const paginatedApplications =
        Array.isArray(response?.data)
            ? response.data
            : [];

    // Total records matching the current status and search.
    const totalItems = Number(
        response?.total ?? 0
    );

    // Total matching pages.
    const totalPages = Math.max(
        1,
        Number(response?.totalPages ?? 1)
    );

    const activePage = Math.min(
        currentPage,
        totalPages
    );


    const handleStatusChange = (nextStatus) => {
        setStatus(nextStatus);
        setCurrentPage(1);
        clearSearch();
    };


    const openDecisionModal = (application, nextDecision) => {
        if (
            !canDecide ||
            isFetching ||
            decisionMutation.isPending
        ) {
            return;
        }
        if (application.status !== "PENDING") {
            toast.error("Only pending applications can be processed.");
            return;
        }

        setSelectedApplication(application);
        setDecision(nextDecision);
        setDecisionError("");
    };

    const closeDecisionModal = () => {
        if (decisionMutation.isPending) return;
        setSelectedApplication(null);
        setDecision(null);
        setDecisionError("");
        decisionMutation.reset();
    };

    const handleConfirmDecision = () => {
        if (!canDecide || !selectedApplication || !decision || decisionMutation.isPending) {
            return;
        }

        const applicationId = getEntityId(selectedApplication);
        if (typeof applicationId !== "string" || !/^[a-f\d]{24}$/i.test(applicationId)) {
            setDecisionError("Invalid application ID.");
            return;
        }

        if (!["APPROVED", "REJECTED"].includes(decision)) {
            setDecisionError("Invalid application decision.");
            return;
        }

        setDecisionError("");
        decisionMutation.mutate({ applicationId, decision });
    };

    const columns = (() => {
        const result = [
            {
                header: "FULL NAME",
                key: "fullName",
                render: (row) => (
                    <span className={commonStyles.cellText}>
                        {row.fullName || "—"}
                    </span>
                ),
            },
            {
                header: "EMAIL ADDRESS",
                key: "email",
                render: (row) => row.email || "—",
            },
            {
                header: "PHONE NUMBER",
                key: "phoneNumber",
                render: (row) => row.phoneNumber || "—",
            },
            {
                header: "APPLICATION STATUS",
                key: "status",
                render: (row) => (<ApplicationStatus status={row.status} />),
            },
            {
                header: "APPLIED ON",
                key: "createdAt",
                render: (row) => (
                    <span className={commonStyles.cellDate}>
                        {formatDateTime(row.createdAt)}
                    </span>
                ),
            },
        ];

        if (status !== "PENDING") {
            result.push({
                header: "DECIDED ON",
                key: "decidedAt",
                render: (row) => formatDateTime(row.decidedAt),
            });

            result.push({
                header: "DECIDED BY",
                key: "decidedBy",
                render: (row) => row.decidedBy?.fullName || getEntityId(row.decidedBy) || "—",
            });
        }

        if (status === "APPROVED") {
            result.push({
                header: "ADMIN ID",
                key: "adminId",
                render: (row) => getEntityId(row.adminId) || "—",
            });
        }


        if (canDecide && status === "PENDING") {
            result.push({
                header: "ACTIONS",
                key: "actions",
                render: (row) => (
                    <div className={commonStyles.actionBtns}>
                        <button
                            type="button"
                            className={commonStyles.viewBtn}
                            title="Approve Application"
                            aria-label="Approve Application"
                            disabled={
                                isFetching ||
                                decisionMutation.isPending ||
                                row.status !== "PENDING"
                            }
                            onClick={() => openDecisionModal(row, "APPROVED")}
                        >
                            <CheckCircle size={18} />
                        </button>

                        <button
                            type="button"
                            className={commonStyles.deleteBtn}
                            title="Reject Application"
                            aria-label="Reject Application"
                            disabled={
                                isFetching ||
                                decisionMutation.isPending ||
                                row.status !== "PENDING"
                            }
                            onClick={() => openDecisionModal(row, "REJECTED")}
                        >
                            <XCircle size={18} />
                        </button>
                    </div>
                ),
            });
        }

        return result;
    })();

    return (
        <div className={`${commonStyles.pageContainer} ${listing.page}`}>
            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>
                    Admin Applications
                </h1>

                <div className={`${commonStyles.actions} ${listing.actions}`}>
                    <SearchInput
                        value={search}
                        onChange={setSearch}
                        onSearch={submitSearch}
                        ariaLabel="Search admin applications"
                        maxLength={100}
                        className={listing.search}
                    />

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

            <div
                className={commonStyles.tabs}
                role="tablist"
                aria-label="Application status"
            >
                {APPLICATION_STATUSES.map((item) => (
                    <button
                        key={item.value}
                        type="button"
                        role="tab"
                        aria-selected={status === item.value}
                        className={status === item.value ? commonStyles.tabActive : commonStyles.tab}
                        onClick={() => handleStatusChange(item.value)}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {isLoading ? (
                <Loader text="Loading Admin Applications..." />
            ) : isError ? (
                <div
                    className={`${commonStyles.card} ${listing.card}`}
                    role="alert"
                    style={{ padding: "24px" }}
                >
                    <h3>Unable to load applications</h3>
                    <p>
                        {error?.message || "Something went wrong."}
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
                    <div className={`${commonStyles.card} ${listing.card}`}>
                        <div
                            className={listing.tableScroll}
                        >
                            <Table
                                columns={columns}
                                data={paginatedApplications}
                                loading={isFetching}
                            />
                        </div>
                        <div className={listing.paginationShell}>
                            <Pagination
                                currentPage={activePage}
                                totalPages={totalPages}
                                totalItems={totalItems}
                                onPageChange={setCurrentPage}
                                itemName="applications"
                            />
                        </div>
                    </div>
                </>
            )}


            <Modal
                isOpen={canDecide && Boolean(selectedApplication)}
                onClose={closeDecisionModal}
                title={decision === "APPROVED" ? "Approve Admin Application" : "Reject Admin Application"}
                maxWidth="500px"
            >
                {selectedApplication && (
                    <div>
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "center",
                                marginBottom: "20px",
                            }}
                        >
                            {decision === "APPROVED" ? (
                                <CheckCircle
                                    size={48}
                                    color="#059669"
                                />
                            ) : (
                                <XCircle
                                    size={48}
                                    color="#dc2626"
                                />
                            )}
                        </div>

                        <div style={{ textAlign: "center", marginBottom: "24px" }}>
                            <h3>
                                {decision === "APPROVED" ? "Approve this application?" : "Reject this application?"}
                            </h3>

                            <p
                                style={{
                                    color: "#64748b",
                                    fontSize: "14px",
                                    lineHeight: "1.6",
                                }}
                            >
                                {decision === "APPROVED" ? "A new administrator account will be created. RBAC roles must be assigned separately." : "This application will be rejected and no administrator account will be created."}
                            </p>
                        </div>

                        <div
                            style={{
                                background: "#f8fafc",
                                border: "1px solid #e2e8f0",
                                borderRadius: "8px",
                                padding: "16px",
                                marginBottom: "20px",
                            }}
                        >
                            {[
                                {
                                    label: "Full Name",
                                    value: selectedApplication.fullName,
                                },
                                {
                                    label: "Email Address",
                                    value: selectedApplication.email,
                                },
                                {
                                    label: "Phone Number",
                                    value: selectedApplication.phoneNumber,
                                },
                                {
                                    label: "Applied On",
                                    value: formatDateTime(
                                        selectedApplication.createdAt
                                    ),
                                },
                            ].map((field) => (
                                <div
                                    key={field.label}
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "flex-start",
                                        gap: "16px",
                                        padding: "8px 0",
                                        fontSize: "13px",
                                    }}
                                >
                                    <span style={{ color: "#64748b" }}>
                                        {field.label}
                                    </span>

                                    <strong
                                        style={{
                                            color: "#1e293b",
                                            textAlign: "right",
                                            overflowWrap: "anywhere",
                                        }}
                                    >
                                        {field.value || "—"}
                                    </strong>
                                </div>
                            ))}
                        </div>

                        {decisionError && (
                            <div
                                role="alert"
                                style={{
                                    background: "#fef2f2",
                                    color: "#b91c1c",
                                    border: "1px solid #fecaca",
                                    padding: "12px",
                                    borderRadius: "6px",
                                    marginBottom: "16px",
                                    fontSize: "13px",
                                }}
                            >
                                {decisionError}
                            </div>
                        )}

                        <div
                            style={{
                                display: "flex",
                                justifyContent: "flex-end",
                                gap: "12px",
                            }}
                        >
                            <button
                                type="button"
                                className={commonStyles.secondaryBtn}
                                disabled={decisionMutation.isPending}
                                onClick={closeDecisionModal}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className={commonStyles.primaryBtn}
                                disabled={decisionMutation.isPending}
                                onClick={handleConfirmDecision}
                                style={
                                    decision === "REJECTED"
                                        ? {
                                            background: "#dc2626",
                                            borderColor: "#dc2626",
                                            color: "#ffffff",
                                        }
                                        : {}
                                }
                            >
                                {decisionMutation.isPending ? (
                                    <>
                                        <RefreshCw
                                            size={16}
                                            className={commonStyles.spin}
                                        />

                                        Processing...
                                    </>
                                ) : decision === "APPROVED" ? (
                                    "Confirm Approval"
                                ) : (
                                    "Confirm Rejection"
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default ManageAdminApplications;
