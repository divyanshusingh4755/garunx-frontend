import MenuManagement from "./MenuManagement";
import PolicyMappings from "./PolicyMappings";
import { usePermission } from "../../../hooks/usePermission";
import detailUI from "../../../styles/adminDetail.module.css";
import { collectListing, searchSortListing } from "../../listingCollection";
import useListingSelection from "../../../components/UI/Table/useListingSelection";
import listing from "../../../styles/listing.module.css";
import React, { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  X,
  Check,
  ArrowLeft,
  Settings2,
  UserCheck,
  Loader2,
  Download,
} from "lucide-react";
import { exportToCSV } from "../../../utils/exportUtils";
import {
  fetchAllPermissions,
  updatePermission,
  togglePermissionStatus,
} from "../../../services/rbacServices";
import usersStyles from "../../Users/users.module.css";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import PermissionForm from "./PermissionForm";
import styles from "./permissions.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";
import PermissionGuard from "../../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Permission Name", key: "name", sortable: true },
  _id: { header: "ID", key: "_id" },
  module: { header: "Module", key: "module", sortable: true },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const ManagePermissions = () => {
  const { canAccess, isSuperAdmin } = usePermission();
  const canExport = canAccess("rbac.read") && canAccess("rbac.permission_export");
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [showMenus, setShowMenus] = useState(false);
  const [showMappings, setShowMappings] = useState(false);
  const [selectedPermission, setSelectedPermission] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Search, Filter & Pagination States
  const [currentPage, setCurrentPage] = useState(1);
  const [tempFilters, setTempFilters] = useState({ searchTerm: "", module: "" });
  const [appliedFilters, setAppliedFilters] = useState({ searchTerm: "", module: "" });
  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, searchTerm: value }));
      setTempFilters((previous) => ({ ...previous, searchTerm: value }));
      setCurrentPage(1);
    },
  });

  const handleApplyFilters = () => {
    const searchTerm = quickSearch.trim();
    submitSearch(searchTerm);
    const nextFilters = { ...tempFilters, searchTerm };
    setAppliedFilters(nextFilters);
    setTempFilters(nextFilters);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    const reset = { searchTerm: "", module: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState(["name", "module", "description", "status"]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  const {
    data: permissionsResponse,
    isLoading,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ["permissions", appliedFilters.module, activeStatus],
    queryFn: () =>
      collectListing(fetchAllPermissions, {
        module: appliedFilters.module || undefined,
        isActive:
          activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      }),
  });

  const permissions = useMemo(() => {
    return Array.isArray(permissionsResponse)
      ? permissionsResponse
      : permissionsResponse?.data || [];
  }, [permissionsResponse]);

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      updatePermission({ id: selectedPermission._id?.$oid || selectedPermission._id, payload }),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["permissions"] });
      const newData = updatedData.data || updatedData;

      const normalizedData = {
        ...newData,
        id: newData._id?.$oid || newData._id,
      };

      setSelectedPermission(normalizedData);
      setEditingField(null);
      toast.success("Permission updated successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || "Update failed");
    },
  });

  const filteredData = useMemo(
    () =>
      searchSortListing(
        permissions,
        appliedFilters.searchTerm,
        ["name", "key", "description", "module"],
        sortConfig,
      ),
    [permissions, appliedFilters.searchTerm, sortConfig],
  );
  const itemsPerPage = 17;

  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));

  const paginatedData = useMemo(() => {
    const startIndex = (Math.min(currentPage, totalPages) - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage, totalPages]);

  const pageToShow = Math.min(currentPage, totalPages);

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => togglePermissionStatus({ id, isActive: !currentStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["permissions"] });
      toast.success("Status updated");
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || error?.message || "Failed to update status");
    },
  });

  // Handlers
  const selection = useListingSelection(
    paginatedData,

    JSON.stringify([pageToShow, appliedFilters, sortConfig, activeStatus]),

    isLoading || isFetching || isError || !canExport,
  );

  const handleExport = () => {
    if (!canExport || selection.disabled || !visibleKeys.length) {
      return;
    }

    const dataToExport = selection.exportRows.map((row) => ({
      name: row.name,

      _id: row._id?.$oid ?? row._id,

      module: row.module,

      description: row.description,

      status: row.isActive !== false ? "Active" : "Inactive",
    }));

    return exportToCSV(
      dataToExport,

      "Permissions_Report",

      visibleKeys,
    );
  };

  const handleEdit = (item) => {
    setSelectedPermission(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedPermission(null);
    setEditingField(null);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleInlineUpdate = (key) => {
    if (!(canAccess("rbac.manage") && isSuperAdmin)) return;
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      name: key === "name" ? editValue : selectedPermission.name,
      module: key === "module" ? editValue : selectedPermission.module,
      description: key === "description" ? editValue : selectedPermission.description,
    };
    updateMutation.mutate(payload);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "_id") {
        config.render = (row) => (
          <span style={{ fontSize: "12px", color: "#707eae" }}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <span className={styles.locationNameLink} onClick={() => handleEdit(row)}>
            {row.name}
          </span>
        );
      } else if (key === "description") {
        config.render = (row) => (
          <div
            style={{
              maxWidth: "300px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {row.description}
          </div>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.isActive !== false;
          return (
            <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {isRowActive ? "Active" : "Inactive"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button className={commonStyles.editBtn} onClick={() => handleEdit(row)} title="Edit">
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            hidden={!(canAccess("rbac.manage") && isSuperAdmin)}
            disabled={!(canAccess("rbac.manage") && isSuperAdmin)}
            title={row.isActive !== false ? "Deactivate" : "Activate"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (canAccess("rbac.manage") && isSuperAdmin)
                statusMutation.mutate({
                  id: row._id?.$oid || row._id,
                  currentStatus: row.isActive !== false,
                });
            }}
          >
            {row.isActive !== false ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      ),
      width: "120px",
    });

    return cols;
  }, [visibleKeys, statusMutation, canAccess, isSuperAdmin]);

  if (showMenus && isSuperAdmin && canAccess("rbac.manage"))
    return <MenuManagement onBack={() => setShowMenus(false)} />;
  if (showMappings && isSuperAdmin && canAccess("rbac.manage"))
    return <PolicyMappings onBack={() => setShowMappings(false)} />;

  if (view === "detail" && selectedPermission) {
    return (
      <div className={detailUI.container}>
        <div className={detailUI.tableHeaderSection}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={detailUI.tableTitle}>Permission Details</h2>
          </div>
        </div>

        <div className={detailUI.tabNav}>
          <span className={detailUI.activeTab}>Details Overview</span>
        </div>

        <div className={detailUI.detailViewContainer}>
          {[
            { label: "Permission Name", key: "name", value: selectedPermission.name },
            { label: "Module", key: "module", value: selectedPermission.module },
            {
              label: "Description",
              key: "description",
              value: selectedPermission.description,
            },
          ].map((field) => (
            <div
              key={field.key}
              className={detailUI.detailRow}
              style={
                field.key === "description"
                  ? { gridColumn: "1 / -1", alignItems: "flex-start" }
                  : {}
              }
            >
              <div
                className={`${detailUI.inlineRowWrapper} ${field.key === "description" ? detailUI.stackedRow : ""}`}
              >
                <label className={detailUI.fieldLabel}>{field.label}</label>
                <div
                  className={detailUI.fieldValueWrapper}
                  style={field.key === "description" ? { width: "100%" } : {}}
                >
                  {editingField === field.key ? (
                    <div
                      className={detailUI.editInputGroup}
                      style={field.key === "description" ? { alignItems: "flex-start" } : {}}
                    >
                      {field.key === "description" ? (
                        <textarea
                          className={detailUI.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          style={{ minHeight: "80px", resize: "vertical" }}
                          autoFocus
                        />
                      ) : (
                        <input
                          className={detailUI.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                      )}
                      <Check
                        size={18}
                        className={detailUI.saveIcon}
                        onClick={() => handleInlineUpdate(field.key)}
                      />
                      <X
                        size={18}
                        className={detailUI.cancelIcon}
                        onClick={() => setEditingField(null)}
                      />
                    </div>
                  ) : (
                    <>
                      <span
                        className={detailUI.fieldValue}
                        style={
                          field.key === "description"
                            ? { whiteSpace: "pre-wrap", wordBreak: "break-word" }
                            : {}
                        }
                      >
                        {field.value || "N/A"}
                      </span>
                      <Pencil
                        size={18}
                        className={detailUI.editIcon}
                        onClick={() => {
                          if (!(canAccess("rbac.manage") && isSuperAdmin)) return;
                          setEditingField(field.key);
                          setEditValue(field.value ?? "");
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {/* Header */}
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Permissions</h1>
        {isSuperAdmin && canAccess("rbac.manage") && (
          <button className={commonStyles.primaryBtn} onClick={() => setShowMappings(true)}>
            Permission Mapping
          </button>
        )}
        {isSuperAdmin && canAccess("rbac.manage") && (
          <button className={commonStyles.primaryBtn} onClick={() => setShowMenus(true)}>
            Menu Management
          </button>
        )}
        <div className={`${commonStyles.actions} ${listing.actions}`}>
          {/* Search Box */}
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search permissions"
            className={listing.search}
          />

          {/* Filter Dropdown */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={commonStyles.secondaryBtn}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.searchTerm || appliedFilters.module) && (
                <span className={styles.activeFilterDot}></span>
              )}
            </button>
            {showFilters && (
              <>
                <div
                  onClick={() => setShowFilters(false)}
                  className={commonStyles.invisibleOverlay}
                ></div>
                <div className={`${commonStyles.filterPopup} ${listing.filterPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <h4>Filter Permissions</h4>
                    <X
                      size={16}
                      onClick={() => setShowFilters(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Module</label>
                      <input
                        type="text"
                        placeholder="e.g. USER_MANAGEMENT"
                        value={tempFilters.module}
                        onChange={(e) => setTempFilters({ ...tempFilters, module: e.target.value })}
                        className={commonStyles.input}
                      />
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button onClick={handleResetFilters} className={commonStyles.resetBtn}>
                      Reset
                    </button>
                    <button onClick={handleApplyFilters} className={commonStyles.applyBtn}>
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capabilities={["rbac.read", "rbac.permission_export"]} match="ALL">
            <button
              type="button"

              className={commonStyles.secondaryBtn}

              disabled={selection.disabled || !visibleKeys.length}

              title={!visibleKeys.length ? "Select at least one export column" : selection.title}

              onClick={handleExport}
            >
              <Download size={14} />

              {selection.label}
            </button>
          </PermissionGuard>

          {/* Column Manager */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              onClick={() => setShowColManager(!showColManager)}
              className={commonStyles.secondaryBtn}
            >
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  onClick={() => setShowColManager(false)}
                  className={commonStyles.invisibleOverlay}
                ></div>
                <div className={`${commonStyles.colDropdown} ${listing.columnPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <h4>Manage Columns</h4>
                    <X
                      size={16}
                      onClick={() => setShowColManager(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() => toggleColumn(key)}
                        />
                        <span>{MASTER_COLUMN_CONFIGS[key].header}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {canAccess("rbac.manage") && isSuperAdmin && (
            <button
              onClick={() => {
                if (!(canAccess("rbac.manage") && isSuperAdmin)) return;
                setSelectedPermission(null);
                setIsModalOpen(true);
              }}
              className={commonStyles.primaryBtn}
            >
              <Plus size={18} /> Add Permission
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            onClick={() => setActiveStatus(s)}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Table Card */}
      <div className={`${commonStyles.card} ${listing.card}`}>
        <div className={listing.tableScroll}>
          {isLoading ? (
            <div className={commonStyles.loadingState}>
              <Loader />
            </div>
          ) : isError ? (
            <div className={commonStyles.errorState}>
              Failed to load permissions. Please try again.
            </div>
          ) : (
            <Table
              columns={[selection.column, ...dynamicColumns]}
              data={paginatedData}
              sortConfig={sortConfig}
              onSort={(key) => {
                setSortConfig((prev) => ({
                  key,
                  direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
                }));
              }}
            />
          )}
        </div>
        {!isLoading && !isError && totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={filteredData.length}
              onPageChange={setCurrentPage}
              itemName="permissions"
            />
          </div>
        )}
      </div>

      <Modal
        isOpen={
          isModalOpen &&
          (selectedPermission
            ? canAccess("rbac.manage") && isSuperAdmin
            : canAccess("rbac.manage") && isSuperAdmin)
        }
        onClose={() => setIsModalOpen(false)}
        title="Add New Permission"
        compact
        width="600px"
      >
        <PermissionForm
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["permissions"] });
          }}
        />
      </Modal>
    </div>
  );
};

export default ManagePermissions;
