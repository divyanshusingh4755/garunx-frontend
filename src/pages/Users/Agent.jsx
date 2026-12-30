import { usePermission } from "../../hooks/usePermission";
import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState } from "react";
import { Trash2, UserCheck, Filter, Download, Settings2, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { fetchUsers } from "../../services/userServices";
import axiosInstance from "../../api/axiosInstance";
import { exportDataAPI } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./users.module.css";
import listStyles from "../../styles/listing.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import {
  emptyFilters,
  normalizeFilters,
  loadCoordinatorPage,
  userId,
  pageUserIds,
  selectedPageIds,
  exportUserIds,
} from "./coordinatorsListData";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_AGENT_COLUMNS = {
  fullName: { header: "User Name", key: "fullName", sortable: true, width: "240px" },
  email: { header: "Email", key: "email", sortable: true, width: "320px" },
  phoneNumber: { header: "Phone", key: "phoneNumber", width: "140px" },
  kycStatus: { header: "KYC Status", key: "kycStatus", width: "140px" },
  createdAt: { header: "Created On", key: "createdAt", sortable: true, width: "140px" },
  role: { header: "Role", key: "role", width: "110px" },
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const date = new Date(dateStr?.$date || dateStr);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const lookupPhone = async (phone) =>
  (
    await axiosInstance.get(`/auth/get-user-by-email-or-phone/${encodeURIComponent(phone)}`, {
      params: { role: "COORDINATOR" },
    })
  ).data;

const Agents = () => {
  const { canAccess } = usePermission();
  const canExport = canAccess("coordinator.read") && canAccess("coordinator.export");
  const queryClient = useQueryClient();
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "email",
    "phoneNumber",
    "kycStatus",
    "createdAt",
  ]);
  const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
  const [tempFilters, setTempFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [selectedIds, setSelectedIds] = useState([]);
  const [isExporting, setIsExporting] = useState(false);
  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, search: value }));
      setTempFilters((previous) => ({ ...previous, search: value }));
      setPage(1);
      setSelectedIds([]);
    },
  });

  const agentsQuery = useQuery({
    queryKey: ["agents", page, activeStatus, appliedFilters, sortConfig],
    queryFn: () =>
      loadCoordinatorPage(
        {
          page,
          status: activeStatus,
          filters: appliedFilters,
          sort: sortConfig,
        },
        { fetchUsers, lookupPhone },
      ),
    retry: false,
  });

  const coordinators = agentsQuery.data?.coordinators ?? [];
  const ids = pageUserIds(coordinators);
  const selected = selectedPageIds(coordinators, selectedIds);
  const exportIds = exportUserIds(coordinators, selectedIds);

  const mutation = useMutation({
    mutationFn: async ({ id, currentStatus }) => {
      if (!canAccess("coordinator.status")) throw new Error("Access denied");
      const response = await axiosInstance.patch(`/auth/deactivate-user/${id}`, {
        status: !currentStatus,
      });
      if (response.data?.success !== true) {
        throw new Error(response.data?.message || "Failed to update account status");
      }
      return response.data;
    },
    onSuccess: async (data, { id, currentStatus }) => {
      setSelectedIds((previous) => previous.filter((selectedId) => selectedId !== id));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["agents"] }),
        queryClient.invalidateQueries({ queryKey: ["user", id] }),
      ]);
      toast.success(
        data.message || (currentStatus ? "Coordinator deactivated" : "Coordinator activated"),
      );
    },
    onError: (error) =>
      toast.error(
        error.response?.data?.message || error.message || "Failed to update account status",
      ),
  });
  const busy = agentsQuery.isFetching || agentsQuery.isError || mutation.isPending || isExporting;

  const resetPage = () => {
    setPage(1);
    setSelectedIds([]);
  };
  const applyFilters = (filters) => {
    const normalized = normalizeFilters(filters);
    // Synchronize the quick-search input and cancel pending searches.
    setQuickSearch(normalized.search);
    submitSearch(normalized.search);
    setAppliedFilters(normalized);
    setTempFilters(normalized);
    resetPage();
    setShowFilters(false);
  };

  const handleSort = (key) => {
    if (key === "createdAt" && sortConfig.key === key && sortConfig.direction === "desc") {
      toast("Joined On is currently supported newest first only.");
      return;
    }
    setSortConfig((previous) => ({
      key,
      direction:
        key === "createdAt"
          ? "desc"
          : previous.key === key && previous.direction === "asc"
            ? "desc"
            : "asc",
    }));
    resetPage();
  };

  const handleStatus = (row) => {
    const id = userId(row);
    if (!canAccess("coordinator.status") || busy || !id || typeof row.isActive !== "boolean")
      return;
    const action = row.isActive ? "Deactivate" : "Activate";
    const message = `${action} ${row.fullName || "this coordinator"}?${row.isActive ? " Existing login sessions will be revoked." : ""}`;
    if (!window.confirm(message)) return;
    mutation.mutate({ id, currentStatus: row.isActive });
  };

  const handleExport = async () => {
    if (!canExport) {
      return;
    }

    if (busy || !exportIds.length) return;
    setIsExporting(true);
    try {
      await exportDataAPI("/auth/export-users", { userIds: exportIds }, "Coordinators");
    } finally {
      setIsExporting(false);
    }
  };

  const allSelected = ids.length > 0 && selected.length === ids.length;
  const columns = [
    {
      header: (
        <input
          type="checkbox"
          aria-label="Select all coordinators on this page"
          checked={allSelected}
          ref={(element) => {
            if (element) element.indeterminate = selected.length > 0 && !allSelected;
          }}
          disabled={busy || !ids.length}
          onChange={(e) => setSelectedIds(e.target.checked ? ids : [])}
        />
      ),
      render: (row) => {
        const id = userId(row);
        return (
          <input
            type="checkbox"
            aria-label={`Select ${row.fullName || "coordinator"}`}
            checked={!!id && selected.includes(id)}
            disabled={busy || !id}
            onChange={(e) =>
              setSelectedIds((previous) =>
                e.target.checked
                  ? [...new Set([...previous, id])]
                  : previous.filter((value) => value !== id),
              )
            }
          />
        );
      },
      width: "40px",
    },
    ...Object.keys(MASTER_AGENT_COLUMNS)
      .filter((key) => visibleKeys.includes(key))
      .map((key) => {
        const config = { ...MASTER_AGENT_COLUMNS[key] };
        if (key === "email") config.render = (row) => row.email || "—";
        if (key === "kycStatus")
          config.render = (row) => <span>{row.documentVerification?.status || "PENDING"}</span>;
        if (key === "createdAt") config.render = (row) => formatDate(row.createdAt);
        if (key === "fullName")
          config.render = (row) =>
            userId(row) ? (
              <Link
                className={`${styles.clickableName} ${listStyles.userLink}`}
                to={`/coordinators/${userId(row)}`}
              >
                {row.fullName || "N/A"}
              </Link>
            ) : (
              <span>{row.fullName || "N/A"}</span>
            );
        return config;
      }),
    {
      header: "Status",
      render: (row) =>
        typeof row.isActive === "boolean" ? (
          <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        ) : (
          "—"
        ),
    },
    {
      header: "Actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <PermissionGuard capabilities={["coordinator.read", "coordinator.export"]} match="ALL">
            <button
              type="button"
              className={commonStyles.deleteBtn}
              title={row.isActive ? "Deactivate coordinator" : "Activate coordinator"}
              aria-label={row.isActive ? "Deactivate coordinator" : "Activate coordinator"}
              disabled={busy || !userId(row) || typeof row.isActive !== "boolean"}
              onClick={() => handleStatus(row)}
            >
              {row.isActive ? (
                <Trash2 size={16} color="#ee5d50" />
              ) : (
                <UserCheck size={16} color="#015F9D" />
              )}
            </button>
          </PermissionGuard>
        </div>
      ),
    },
  ];

  const closeFilters = () => setShowFilters(false);

  return (
    <div className={`${commonStyles.pageContainer} ${listStyles.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Coordinators</h1>
        <div className={`${commonStyles.actions} ${listStyles.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search coordinators"
            className={listStyles.search}
          />
          <div className={`${commonStyles.relative} ${listStyles.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              type="button"
              aria-expanded={showFilters}
              onClick={() => {
                if (!showFilters) setTempFilters({ ...appliedFilters });
                setShowFilters(!showFilters);
                setShowColManager(false);
              }}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.search || appliedFilters.phoneNumber) && (
                <span className={listStyles.activeFilterDot} />
              )}
            </button>
            {showFilters && (
              <>
                <div className={commonStyles.invisibleOverlay} onClick={closeFilters} />
                <form
                  className={`${commonStyles.filterPopup} ${listStyles.filterPopup}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    applyFilters(tempFilters);
                  }}
                >
                  <div className={commonStyles.popupHeader}>
                    <span>Filter Coordinators</span>
                    <button
                      type="button"
                      className={listStyles.closeButton}
                      aria-label="Close filters"
                      onClick={closeFilters}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label htmlFor="coordinator-filter-search">Search (Name/Email)</label>
                      <input
                        id="coordinator-filter-search"
                        placeholder="e.g. Abhay"
                        value={tempFilters.search}
                        onChange={(e) =>
                          setTempFilters((previous) => ({ ...previous, search: e.target.value }))
                        }
                      />
                    </div>
                    <div className={commonStyles.inputBox}>
                      <label htmlFor="coordinator-filter-phone">Phone Number</label>
                      <input
                        id="coordinator-filter-phone"
                        type="tel"
                        placeholder="Exact registered number"
                        value={tempFilters.phoneNumber}
                        onChange={(e) =>
                          setTempFilters((previous) => ({
                            ...previous,
                            phoneNumber: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className={`${commonStyles.popupFooter} ${listStyles.filterFooter}`}>
                    <button
                      type="button"
                      className={commonStyles.resetBtn}
                      onClick={() => applyFilters(emptyFilters())}
                    >
                      Reset
                    </button>
                    <button type="submit" className={commonStyles.applyBtn}>
                      Apply
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
          <PermissionGuard capabilities={["coordinator.read", "coordinator.export"]} match="ALL">
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={busy || !exportIds.length}
              title={selected.length ? "Export selected coordinators" : "Export current page"}
              onClick={handleExport}
            >
              <Download size={14} />{" "}
              {isExporting
                ? "Exporting..."
                : selected.length
                  ? `Export (${selected.length})`
                  : "Export"}
            </button>
          </PermissionGuard>
          <div className={`${commonStyles.relative} ${listStyles.popupAnchor}`}>
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              aria-expanded={showColManager}
              onClick={() => {
                setShowColManager(!showColManager);
                setShowFilters(false);
              }}
            >
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />
                <div className={`${commonStyles.colDropdown} ${listStyles.columnPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <button
                      type="button"
                      className={listStyles.closeButton}
                      aria-label="Close column settings"
                      onClick={() => setShowColManager(false)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className={commonStyles.optionsList}>
                    {Object.keys(MASTER_AGENT_COLUMNS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() =>
                            setVisibleKeys((previous) =>
                              previous.includes(key)
                                ? previous.filter((value) => value !== key)
                                : [...previous, key],
                            )
                          }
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
        {["All", "Active", "Inactive"].map((status) => (
          <button
            type="button"
            key={status}
            aria-pressed={activeStatus === status}
            className={activeStatus === status ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(status);
              resetPage();
            }}
          >
            {status}
          </button>
        ))}
      </div>

      <div className={`${commonStyles.card} ${listStyles.card}`}>
        {agentsQuery.isError && (
          <div className={listStyles.errorState} role="alert">
            {agentsQuery.data
              ? "Could not refresh coordinators. Showing previous results."
              : "Could not load coordinators."}
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => agentsQuery.refetch()}
            >
              Retry
            </button>
          </div>
        )}
        {(!agentsQuery.isError || agentsQuery.data) && (
          <div className={`${listStyles.tableScroll} ${listStyles.selectionTable}`}>
            <Table
              columns={columns}
              data={coordinators}
              loading={agentsQuery.isPending}
              sortConfig={sortConfig}
              onSort={handleSort}
            />
          </div>
        )}
        {agentsQuery.data && (
          <div className={listStyles.paginationShell}>
            <Pagination
              currentPage={agentsQuery.data.page}
              totalPages={agentsQuery.data.pages}
              totalItems={agentsQuery.data.total}
              itemName="coordinators"
              onPageChange={(next) => {
                setPage(next);
                setSelectedIds([]);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default Agents;
