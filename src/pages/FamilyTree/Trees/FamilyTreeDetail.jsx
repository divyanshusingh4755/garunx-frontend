import { usePermission } from "../../../hooks/usePermission";
import React, {
    useMemo,
    useCallback,
    useState,
    useRef,
} from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw, Download } from "lucide-react";
import { fetchFamilyTree } from "../../../services/familyTreeServices";
import { exportDataAPI, extractExportId } from "../../../utils/exportUtils";
import Loader from "../../../components/UI/Loader/Loader";
import FamilyTreeGraph from "../../../components/FamilyTree/FamilyTreeGraph";
import { formatFamilyValue } from "../../../components/FamilyTree/familyTreeLayout";
import FamilyTreeMembers from "./tabs/FamilyTreeMembers";
import FamilyTreeOwner from "./tabs/FamilyTreeOwner";
import FamilyTreeLinkedUsers from "./tabs/FamilyTreeLinkedUsers";
import FamilyTreeResearch from "./tabs/FamilyTreeResearch";
import styles from "../../Service/serviceDetail.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import PermissionGuard from "../../../components/RBAC/PermissionGuard";

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const DetailField = ({ label, value }) => (
    <div className={styles.detailRow}>
        <label className={styles.fieldLabel}>
            {label}
        </label>

        <div className={styles.descriptionValue}>
            {value ?? "—"}
        </div>
    </div>
);

const FAMILY_TREE_TABS = [
    {
        label: "Family Tree",
        value: "tree",
    },
    {
        label: "Members",
        value: "members",
    },
    {
        label: "Owner Details",
        value: "owner",
    },
    {
        label: "Linked Users",
        value: "linked-users",
    },
    {
        label: "Research Requests",
        value: "research",
    },
];

const FamilyTreeDetail = ({ ownerId, embedded = false }) => {
    const { canAccess } = usePermission();
    const [isExporting, setIsExporting] =
        useState(false);

    const exportLock = useRef(false);

    const canExport =
        canAccess("family_tree.read_any") &&
        canAccess("family_tree.export_any");
    const visibleTabs = FAMILY_TREE_TABS.filter(tab => tab.value === "owner" ? canAccess("user.read") : tab.value === "research" ? canAccess("family_research.read") : true);
    const navigate = useNavigate();
    const { treeOwnerId: routeOwnerId } = useParams();
    const treeOwnerId = ownerId || routeOwnerId;
    const [searchParams, setSearchParams] = useSearchParams();
    const selectedMemberId = searchParams.get("memberId");
    const requestedTab = searchParams.get("tab");
    const activeTab = visibleTabs.some((tab) => tab.value === requestedTab) ? requestedTab : "tree";
    const {
        data: apiResponse,
        isLoading,
        isFetching,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ["familyTreeDetail", treeOwnerId],
        queryFn: () => fetchFamilyTree(treeOwnerId),
        enabled: Boolean(treeOwnerId) && canAccess("family_tree.read_any"),
        retry: false,
    });

    const familyTree = apiResponse?.familyTree;

    const exportableMemberIds = useMemo(() => {
        const nodes = familyTree?.nodes || [];

        return [
            ...new Set(
                nodes
                    .filter(
                        node =>
                            !node.hidden &&
                            !node.data?.hidden
                    )

                    .map(extractExportId)

                    .filter(
                        id =>
                            typeof id === "string" &&
                            /^[a-fA-F0-9]{24}$/.test(id)
                    )

                    .map(
                        id => id.toLowerCase()
                    )
            ),
        ];
    }, [familyTree]);

    const exportLimitExceeded =
        exportableMemberIds.length > 1000;

    const exportDisabled =
        !canExport ||
        !treeOwnerId ||
        isLoading ||
        isFetching ||
        isError ||
        isExporting ||
        exportLimitExceeded ||
        exportableMemberIds.length === 0;

    // SELECTED FAMILY MEMBER
    const selectedMember = useMemo(() => {
        if (!selectedMemberId) return null;

        return (
            familyTree?.nodes?.find((node) => String(node.id) === selectedMemberId && !node.hidden && !node.data?.hidden) || null
        );
    }, [familyTree, selectedMemberId]);

    const handleMemberSelect = useCallback((memberId) => {
        setSearchParams(
            (previous) => {
                const next = new URLSearchParams(previous);
                if (memberId) {
                    next.set("memberId", memberId);
                } else {
                    next.delete("memberId");
                }
                return next;
            }, { replace: true });
    }, [setSearchParams]);

    const handleTabChange = useCallback((tab) => {
        setSearchParams(
            (previous) => {
                const next = new URLSearchParams(previous);
                if (tab === "tree") {
                    next.delete("tab");
                } else {
                    next.set("tab", tab);
                }
                return next;
            }, { replace: false });
    }, [setSearchParams]);

    const handleViewMember = useCallback((memberId) => {
        if (!memberId) return;

        setSearchParams((previous) => {
            const next = new URLSearchParams(previous);
            next.delete("tab");
            next.set("memberId", String(memberId));
            return next;
        }, { replace: false });
    }, [setSearchParams]);

    const selectedData = selectedMember?.data;
    const treeOwnerName = familyTree?.selfMember?.fullName || "Family Tree";

    if (!canAccess("family_tree.read_any")) return <p>Access denied.</p>;

    // LOADING AND ERROR STATES
    if (isLoading) {
        return (
            <Loader
                fullPage={!embedded}
                text="Loading Family Tree..."
            />
        );
    }

    if (isError || !familyTree) {
        return (
            <div className={styles.container}>
                {!embedded && (
                    <div className={styles.headerActions}>
                        <button
                            type="button"
                            className={styles.backBtn}
                            onClick={() => navigate("/family-tree/trees")}
                        >
                            <ArrowLeft size={16} />
                            Back
                        </button>
                    </div>
                )}

                <h2 className={styles.tableTitle}>
                    Family Tree Details
                </h2>

                <div className="gx-form-card">
                    <p>
                        {error?.response?.data?.message || error?.message || "Unable to load family tree."}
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
            </div>
        );
    }

    const handleExport = async () => {
        if (
            exportDisabled ||
            exportLock.current
        ) {
            return false;
        }

        exportLock.current = true;

        setIsExporting(true);

        try {
            return await exportDataAPI(
                `/family-tree/users/${treeOwnerId}/export`,

                {
                    memberIds: exportableMemberIds,
                },

                "Family_Tree_Export"
            );

        } finally {
            exportLock.current = false;

            setIsExporting(false);
        }
    };

    return (
        <div className={styles.container}>
            {/* Back Navigation */}

            {!embedded && (
                <div className={styles.headerActions}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={() => navigate("/family-tree/trees")}
                    >
                        <ArrowLeft size={16} />
                        Back
                    </button>
                </div>
            )}

            {/* Page Title */}
            <h2 className={styles.tableTitle}>
                {treeOwnerName} — Family Tree
            </h2>

            {/* Existing Detail Page Tab Design */}
            <div
                className={styles.tabNav}
                role="tablist"
                aria-label="Family tree details"
            >
                {visibleTabs.map((tab) => (
                    <span
                        key={tab.value}
                        role="tab"
                        tabIndex={0}
                        aria-selected={activeTab === tab.value}
                        className={activeTab === tab.value ? styles.activeTab : ""}
                        onClick={() => handleTabChange(tab.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                handleTabChange(tab.value);
                            }
                        }}
                    >
                        {tab.label}
                    </span>
                ))}
            </div>

            <div className={styles.detailsMainGrid}>
                {activeTab === "tree" && (
                    <>
                        {/* Family Tree Overview */}
                        <div className={styles.topInfoRow}>
                            <DetailField label="TREE OWNER" value={treeOwnerName} />
                            <DetailField label="TOTAL MEMBERS" value={familyTree.totalMembers ?? 0} />
                            <DetailField
                                label="TREE INTEGRITY"
                                value={familyTree.integrity?.isValid === false ? "Issues Detected" : familyTree.integrity?.isValid === true ? "Valid" : "—"}
                            />
                        </div>

                        {/* Integrity Warning */}
                        {(familyTree.integrity?.errorCount > 0 ||
                            familyTree.integrity?.warningCount > 0) && (
                                <div className="gx-form-card">
                                    <p>
                                        This family tree contains{" "}{familyTree.integrity.errorCount ?? 0}{" error(s) and "}{familyTree.integrity.warningCount ?? 0}{" warning(s)."}
                                    </p>

                                    <p>
                                        Some relationships may not be displayed in their expected positions.
                                    </p>
                                </div>
                            )}

                        {/* Graph Toolbar */}
                        <div className={commonStyles.actions}>
                            <PermissionGuard
                                capabilities={[
                                    "family_tree.read_any",
                                    "family_tree.export_any",
                                ]}
                                match="ALL"
                            >
                                <button
                                    type="button"

                                    className={commonStyles.secondaryBtn}

                                    disabled={exportDisabled}

                                    title={
                                        exportLimitExceeded
                                            ? "A maximum of 1000 family members can be exported at once"
                                            : isExporting
                                                ? "Export in progress"
                                                : exportableMemberIds.length === 0
                                                    ? "No family members available for export"
                                                    : `Export ${exportableMemberIds.length} family members`
                                    }

                                    onClick={handleExport}
                                >
                                    <Download size={16} />

                                    {isExporting
                                        ? "Exporting..."
                                        : "Export"}
                                </button>
                            </PermissionGuard>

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

                        {/* Visual Family Tree */}

                        <FamilyTreeGraph
                            key={treeOwnerId}
                            familyTree={familyTree}
                            selectedMemberId={selectedMemberId}
                            onMemberSelect={handleMemberSelect}
                        />

                        {/* Graph Legend */}

                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 20,
                                color: "#64748b",
                                fontSize: 12,
                            }}
                        >
                            <span>
                                ━━━ Parent Relationship
                            </span>

                            <span>
                                ┄┄┄ Marriage Relationship
                            </span>

                            <span>
                                ● Hidden Structural Connector
                            </span>
                        </div>

                        {exportLimitExceeded && (
                            <div
                                className="gx-form-card"
                                role="status"
                            >
                                <p>
                                    This family tree contains{" "}
                                    {exportableMemberIds.length}{" "}
                                    exportable members.
                                    A maximum of 1000 members can
                                    be exported at once.
                                </p>
                            </div>
                        )}

                        {/* Missing Selected Member */}
                        {selectedMemberId && !selectedMember && (
                            <div className="gx-form-card">
                                The requested family member is unavailable in this tree.
                            </div>
                        )}

                        {/* Selected Member Details */}
                        {selectedData && (
                            <>
                                <h3>Selected Family Member</h3>

                                <div className={styles.topInfoRow}>
                                    <DetailField label="FULL NAME" value={selectedData.fullName} />
                                    <DetailField label="RELATIONSHIP" value={formatFamilyValue(selectedData.relation)} />
                                    <DetailField label="GENDER" value={formatFamilyValue(selectedData.gender)} />
                                    <DetailField label="LIFE STATUS" value={formatFamilyValue(selectedData.lifeStatus)} />
                                    <DetailField label="DATE OF BIRTH" value={formatDate(selectedData.dob)} />

                                    {selectedData.lifeStatus === "DECEASED" && (<DetailField label="DATE OF DEATH" value={formatDate(selectedData.dateOfDeath)} />)}

                                    <DetailField label="NATIVE VILLAGE" value={selectedData.nativeVillage} />
                                    <DetailField label="STATE" value={selectedData.state} />
                                    <DetailField label="DISTRICT" value={selectedData.district} />
                                    <DetailField label="GOTRA" value={selectedData.gotra} />
                                    <DetailField label="FAMILY MEMBER ID" value={selectedMember.id} />
                                </div>
                            </>
                        )}
                    </>
                )}

                {activeTab === "members" && (<FamilyTreeMembers key={treeOwnerId} treeOwnerId={treeOwnerId} onViewMember={handleViewMember} />)}
                {activeTab === "owner" && (<FamilyTreeOwner key={treeOwnerId} treeOwnerId={treeOwnerId} />)}
                {activeTab === "linked-users" && (<FamilyTreeLinkedUsers key={treeOwnerId} treeOwnerId={treeOwnerId} onViewMember={handleViewMember} />)}
                {activeTab === "research" && (<FamilyTreeResearch key={treeOwnerId} treeOwnerId={treeOwnerId} onViewMember={handleViewMember} />)}
            </div>
        </div>
    );
};

export default FamilyTreeDetail;