import React, { useState, useMemo, useEffect } from "react";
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

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Permission Name", key: "name", sortable: true },
  _id: { header: "ID", key: "_id" },
  module: { header: "Module", key: "module", sortable: true },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const ManagePermissions = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedPermission, setSelectedPermission] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    module: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    module: "",
  });

  // Debounce Search Logic
  

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    if (quickSearch !== tempFilters.searchTerm) {
      setQuickSearch(tempFilters.searchTerm);
    }
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { searchTerm: "", module: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "module",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  const { data: permissionsResponse, isLoading, isError } = useQuery({
    queryKey: ["permissions", appliedFilters, sortConfig, activeStatus],
    queryFn: () =>
      fetchAllPermissions({
        searchTerm: appliedFilters.searchTerm || undefined,
        module: appliedFilters.module || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      }),
  });

  const permissions = useMemo(() => {
    return Array.isArray(permissionsResponse) ? permissionsResponse : (permissionsResponse?.data || []);
  }, [permissionsResponse]);

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      updatePermission({ id: selectedPermission._id?.$oid || selectedPermission._id, payload }),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["permissions"]);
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
    }
  });

  const filteredData = useMemo(() => {
    if (!Array.isArray(permissions)) return [];
    if (activeStatus === "Active") {
      return permissions.filter((p) => p.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return permissions.filter((p) => p.isActive === false);
    }
    return permissions;
  }, [permissions, activeStatus]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage]);

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => togglePermissionStatus({ id, isActive: !currentStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries(["permissions"]);
      toast.success("Status updated");
    },
    onError: (err) => {
      toast.error("Failed to update status");
    }
  });

  // Handlers
  const handleExport = () => {
    const dataToExport = filteredData;
    exportToCSV(dataToExport, "Permissions_Report", visibleKeys);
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
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineUpdate = (key) => {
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
          <span
            className={styles.locationNameLink}
            onClick={() => handleEdit(row)}
          >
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
          <button
            className={commonStyles.editBtn}
            onClick={() => handleEdit(row)}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            title={row.isActive !== false ? "Deactivate" : "Activate"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              statusMutation.mutate({ id: row._id?.$oid || row._id, currentStatus: row.isActive !== false });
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
  }, [visibleKeys, statusMutation]);

  if (view === "detail" && selectedPermission) {
    return (
      <div className={styles.container}>
        <div className={styles.tableHeaderSection}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={styles.tableTitle}>Permission Details</h2>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Details Overview</span>
        </div>

        <div className={styles.detailViewContainer} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '40px' }}>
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
              className={styles.detailRow}
              style={field.key === "description" ? { gridColumn: "1 / -1", alignItems: "flex-start" } : {}}
            >
              <div className={styles.inlineRowWrapper} style={field.key === "description" ? { flexDirection: "column", alignItems: "flex-start", width: "100%" } : {}}>
                <label className={styles.fieldLabel} style={field.key === "description" ? { marginBottom: "12px" } : {}}>{field.label}</label>
                <div className={styles.fieldValueWrapper} style={field.key === "description" ? { width: "100%" } : {}}>
                  {editingField === field.key ? (
                    <div className={styles.editInputGroup} style={field.key === "description" ? { alignItems: "flex-start" } : {}}>
                      {field.key === "description" ? (
                        <textarea
                          className={styles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          style={{ minHeight: "80px", resize: "vertical" }}
                          autoFocus
                        />
                      ) : (
                        <input
                          className={styles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                      )}
                      <Check
                        size={18}
                        className={styles.saveIcon}
                        onClick={() => handleInlineUpdate(field.key)}
                      />
                      <X
                        size={18}
                        className={styles.cancelIcon}
                        onClick={() => setEditingField(null)}
                      />
                    </div>
                  ) : (
                    <>
                      <span className={styles.fieldValue} style={field.key === "description" ? { whiteSpace: "pre-wrap", wordBreak: "break-word" } : {}}>
                        {field.value || "N/A"}
                      </span>
                      <Pencil
                        size={18}
                        className={styles.editIcon}
                        onClick={() => {
                          setEditingField(field.key);
                          setEditValue(field.value || "");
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
    <div className={commonStyles.pageContainer}>
      {/* Header */}
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Permissions</h1>
        <div className={commonStyles.actions}>
          {/* Search Box */}
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search permissions..."
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setTempFilters === 'function') setTempFilters((prev) => ({ ...prev, search: quickSearch }));
                  if (typeof setPage === 'function') setPage(1);
                  if (typeof setCurrentPage === 'function') setCurrentPage(1);
                }
              }}
              className={commonStyles.searchInput}
            />
          </div>

          {/* Filter Dropdown */}
          <div className={commonStyles.relative}>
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
                <div className={commonStyles.filterPopup}>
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

          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          {/* Column Manager */}
          <div className={commonStyles.relative}>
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
                <div className={commonStyles.colDropdown}>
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

          <button
            onClick={() => {
              setSelectedPermission(null);
              setIsModalOpen(true);
            }}
            className={commonStyles.primaryBtn}
          >
            <Plus size={18} /> Add Permission
          </button>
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
      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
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
              columns={dynamicColumns}
              data={paginatedData}
              sortConfig={sortConfig}
              onSort={(key) => {
                setSortConfig((prev) => ({
                  key,
                  direction:
                    prev.key === key && prev.direction === "asc" ? "desc" : "asc",
                }));
              }}
            />
          )}
        </div>
        {!isLoading && !isError && totalPages >= 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredData.length}
            onPageChange={setCurrentPage}
            itemName="permissions"
          />
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New Permission"
        width="600px"
      >
        <PermissionForm
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries(["permissions"]);
          }}
        />
      </Modal>
    </div>
  );
};

export default ManagePermissions;
