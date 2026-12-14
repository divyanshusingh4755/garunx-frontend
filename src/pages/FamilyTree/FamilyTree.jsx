import React, { useState, useMemo, useCallback } from "react";
import { Trash2, UserCheck, ChevronLeft, ChevronRight, Filter, Download, Settings2, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers, deactivateUser } from "../../services/userServices";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./users.module.css";
import commonStyles from "../../styles/manageLayout.module.css";

const MASTER_AGENT_COLUMNS = {
    fullName: { header: "Agent Name", key: "fullName", sortable: true },
    email: { header: "Email", key: "email", sortable: true },
    phoneNumber: { header: "Phone", key: "phoneNumber" },
    kycStatus: { header: "KYC Status", key: "kycStatus" },
    createdAt: { header: "Joined On", key: "createdAt", sortable: true },
    role: { header: "Role", key: "role" },
};

const FamilyTree = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    // --- UI States ---
    const [page, setPage] = useState(1);
    const [showColManager, setShowColManager] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [activeStatus, setActiveStatus] = useState("All");

    const [visibleKeys, setVisibleKeys] = useState([
        "fullName",
        "email",
        "phoneNumber",
        "kycStatus",
        "createdAt",
    ]);
    const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
    const [quickSearch, setQuickSearch] = useState("");
    const [tempFilters, setTempFilters] = useState({ search: "", phoneNumber: "" });
    const [appliedFilters, setAppliedFilters] = useState({ search: "", phoneNumber: "" });

    // --- API Fetch ---
    const { data: apiResponse, isLoading } = useQuery({
        queryKey: ["agents", page, appliedFilters, sortConfig, activeStatus],
        queryFn: () =>
            fetchUsers({
                page,
                limit: 10,
                role: "COORDINATOR",
                isComplete: true,
                search: appliedFilters.search || undefined,
                phoneNumber: appliedFilters.phoneNumber || undefined,
                sortBy: sortConfig.key,
                sortOrder: sortConfig.direction,
                isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
            }),
        keepPreviousData: true,
    });

    const mutation = useMutation({
        mutationFn: ({ id, currentStatus }) => deactivateUser(id, currentStatus),
        onSuccess: () => queryClient.invalidateQueries(["agents"]),
    });

    const formatDate = useCallback((dateStr) => {
        if (!dateStr) return "—";
        const d = new Date(dateStr?.$date || dateStr);
        return isNaN(d)
            ? "—"
            : d.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
            });
    }, []);

    const handleUserClick = useCallback((row) => {
        const id = row._id?.$oid || row._id;
        navigate(`/coordinators/${id}`);
    }, [navigate]);

    const handleApplyFilters = () => {
        setAppliedFilters(tempFilters);
        if (quickSearch !== tempFilters.search) {
            setQuickSearch(tempFilters.search);
        }
        setPage(1);
        setShowFilters(false);
    };

    const handleResetFilters = () => {
        const reset = { search: "", phoneNumber: "" };
        setTempFilters(reset);
        setAppliedFilters(reset);
        setQuickSearch("");
        setPage(1);
        setShowFilters(false);
    };


    const columns = useMemo(() => {
        const cols = [{ render: () => <input type="checkbox" />, width: "40px" }];

        Object.keys(MASTER_AGENT_COLUMNS).forEach((key) => {
            if (!visibleKeys.includes(key)) return; // Skip if not visible

            const config = { ...MASTER_AGENT_COLUMNS[key] };
            if (key === "fullName") {
                config.render = (row) => (
                    <span
                        className={styles.clickableName}
                        onClick={() => handleUserClick(row)}
                    >
                        {row.fullName || "N/A"}
                    </span>
                );
            } else if (key === "kycStatus") {
                config.render = (row) => (
                    <span className={styles.statusBadge}>
                        {row.documentVerification?.status || "PENDING"}
                    </span>
                );
            } else if (key === "createdAt") {
                config.render = (row) => formatDate(row.createdAt);
            }
            cols.push(config);
        });

        cols.push({
            header: "Status",
            render: (row) => (
                <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
                    {row.isActive ? "Active" : "Inactive"}
                </span>
            ),
        });

        cols.push({
            header: "Actions",
            render: (row) => (
                <div className={commonStyles.actionBtns}>
                    <button
                        className={commonStyles.deleteBtn}
                        onClick={() => mutation.mutate({ id: row._id?.$oid || row._id, currentStatus: row.isActive })}
                    >
                        {row.isActive ? (
                            <Trash2 size={16} color="#ee5d50" />
                        ) : (
                            <UserCheck size={16} color="#015F9D" />
                        )}
                    </button>
                </div>
            ),
        });
        return cols;
    }, [visibleKeys, mutation, handleUserClick, formatDate]);

    const rawData = apiResponse?.data || [];

    return (
        <div className={commonStyles.pageContainer}>
            {isLoading && <Loader fullPage={true} text="Loading Users..." />}

            <div className={commonStyles.header}>
                <h1 className={commonStyles.title}>Coordinators</h1>
                <div className={commonStyles.actions}>
                    <div className={commonStyles.searchContainer}>
                        <input
                            type="text"
                            placeholder="Quick Search..."
                            className={commonStyles.searchInput}
                            value={quickSearch}
                            onChange={(e) => setQuickSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));
                                    setTempFilters((prev) => ({ ...prev, search: quickSearch }));
                                    setPage(1);
                                }
                            }}
                        />
                    </div>
                    {/* --- Filter Section with Outside Click --- */}
                    <div className={commonStyles.relative}>
                        <button
                            className={commonStyles.secondaryBtn}
                            onClick={() => setShowFilters(!showFilters)}
                        >
                            <Filter size={14} /> Filter
                            {(appliedFilters.search || appliedFilters.phoneNumber) && (
                                <span className={styles.activeFilterDot}></span>
                            )}
                        </button>

                        {showFilters && (
                            <>
                                <div
                                    className={commonStyles.invisibleOverlay}
                                    onClick={() => setShowFilters(false)}
                                />
                                <div className={commonStyles.filterPopup}>
                                    <div className={commonStyles.popupHeader}>
                                        <span>Filter Coordinators</span>
                                        <X
                                            size={14}
                                            className={commonStyles.cursorPointer}
                                            onClick={() => setShowFilters(false)}
                                        />
                                    </div>
                                    <div className={commonStyles.popupBody}>
                                        <div className={commonStyles.inputBox}>
                                            <label>Search (Name/Email)</label>
                                            <input
                                                placeholder="e.g. Abhay"
                                                value={tempFilters.search}
                                                onChange={(e) => setTempFilters({ ...tempFilters, search: e.target.value })}
                                            />
                                        </div>
                                        <div className={commonStyles.inputBox}>
                                            <label>Phone Number</label>
                                            <input
                                                placeholder="e.g. 9595xxxxxx"
                                                value={tempFilters.phoneNumber}
                                                onChange={(e) => setTempFilters({ ...tempFilters, phoneNumber: e.target.value })
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className={commonStyles.popupFooter}>
                                        <button
                                            onClick={handleResetFilters}
                                            className={commonStyles.resetBtn}
                                        >
                                            Reset
                                        </button>
                                        <button
                                            onClick={handleApplyFilters}
                                            className={commonStyles.applyBtn}
                                        >
                                            Apply
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    <button
                        className={commonStyles.secondaryBtn}
                        onClick={() => exportDataAPI("/auth/export-users", { userIds: rawData.map(extractExportId).filter(Boolean) }, "Coordinators")}
                    >
                        <Download size={14} /> Export
                    </button>

                    {/* --- Settings Section with Outside Click --- */}
                    <div className={commonStyles.relative}>
                        <button
                            className={commonStyles.secondaryBtn}
                            onClick={() => setShowColManager(!showColManager)}
                        >
                            <Settings2 size={14} /> Settings
                        </button>
                        {showColManager && (
                            <>
                                <div
                                    className={commonStyles.invisibleOverlay}
                                    onClick={() => setShowColManager(false)}
                                />
                                <div className={commonStyles.colDropdown}>
                                    <div className={commonStyles.popupHeader}>
                                        <span>Manage Columns</span>
                                        <X
                                            size={14}
                                            className={commonStyles.cursorPointer}
                                            onClick={() => setShowColManager(false)}
                                        />
                                    </div>
                                    <div className={commonStyles.optionsList}>
                                        {Object.keys(MASTER_AGENT_COLUMNS).map((key) => (
                                            <label key={key} className={commonStyles.colOption}>
                                                <input
                                                    type="checkbox"
                                                    checked={visibleKeys.includes(key)}
                                                    onChange={() => setVisibleKeys((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key])}
                                                />
                                                {MASTER_AGENT_COLUMNS[key].header}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className={commonStyles.tabs}>
                {["All", "Active", "Inactive"].map((s) => (
                    <button
                        key={s}
                        className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
                        onClick={() => {
                            setActiveStatus(s);
                            setPage(1);
                        }}
                    >
                        {s}
                    </button>
                ))}
            </div>

            <div className={commonStyles.card}>
                <div className={commonStyles.responsiveTable}>
                    <Table
                        columns={columns}
                        data={rawData}
                        sortConfig={sortConfig}
                        onSort={(key) =>
                            setSortConfig((p) => ({
                                key,
                                direction: p.key === key && p.direction === "asc" ? "desc" : "asc",
                            }))
                        }
                    />
                </div>

                {/* Always show pagination if there are pages */}
                {((apiResponse?.pagination?.pages || 1) >= 1) && (
                    <Pagination
                        currentPage={page}
                        totalPages={apiResponse?.pagination?.pages || 1}
                        totalItems={apiResponse?.pagination?.total || rawData.length}
                        onPageChange={setPage}
                        itemName="coordinators"
                    />
                )}
            </div>
        </div>
    );
};

export default FamilyTree;
