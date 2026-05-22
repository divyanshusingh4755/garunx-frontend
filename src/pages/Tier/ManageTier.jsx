import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Filter,
  Download,
  X,
  Settings2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import {
  fetchTiers,
  removeTier,
  updateTier,
  toggleTierStatus,
} from "../../services/tierServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import TierForm from "./TierForm";
import styles from "./tier.module.css";
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Tier Name", key: "name", sortable: true },
  tierReference: { header: "Reference", key: "tierReference", sortable: true },
  _id: { header: "ID", key: "_id" },
  isActive: { header: "Status", key: "isActive" },
  createdAt: { header: "Created At", key: "createdAt" },
};

const ManageTier = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedTier, setSelectedTier] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("All");
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Debounce Search Logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedSearch(quickSearch);
      setCurrentPage(1);
    }, 800);
    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "tierReference",
    "isActive",
    "createdAt",
  ]);

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["tiers", appliedSearch, sortConfig, activeStatusFilter, currentPage],
    queryFn: () =>
      fetchTiers({
        search: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        isActive: activeStatusFilter === "Active" ? true : activeStatusFilter === "Inactive" ? false : undefined,
        page: currentPage,
        limit: 10
      }),
  });

  const tiers = useMemo(() => {
    const list = Array.isArray(data) ? data : (data?.data || []);
    // Local filter fallback as per category functionality
    if (activeStatusFilter === "Active") {
      return list.filter(t => t.isActive !== false);
    }
    if (activeStatusFilter === "Inactive") {
      return list.filter(t => t.isActive === false);
    }
    return list;
  }, [data, activeStatusFilter]);

  const totalPages = data?.totalPages || 1;

  const deleteMutation = useMutation({
    mutationFn: removeTier,
    onSuccess: () => queryClient.invalidateQueries(["tiers"]),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateTier(selectedTier._id?.$oid || selectedTier._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["tiers"]);
      const newData = updatedData.data || updatedData;
      setSelectedTier(newData);
      setEditingField(null);
    }
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleTierStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["tiers"]);
    },
  });

  const handleEdit = (item) => {
    setSelectedTier(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedTier(null);
    setEditingField(null);
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      ...selectedTier,
      [key]: editValue
    };

    // Auto-update reference if name is changed (pattern-matched with Category/Add flow)
    if (key === "name") {
      payload.tierReference = editValue.trim().toUpperCase().replace(/\s+/g, '_') + "_PLAN";
    }

    updateMutation.mutate(payload);
  };

  const handleExport = () => {
    exportToCSV(tiers, "Tiers_Report", visibleKeys);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "_id") {
        config.render = (row) => (
          <span className={styles.idText}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.tierNameLink}
            onClick={() => handleEdit(row)}
          >
            {row.name}
          </span>
        );
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span className={styles.idText}>
            {row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB") : "N/A"}
          </span>
        );
      }

      cols.push(config);
    });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={styles.actionBtns}>
          <button
            className={styles.editBtn}
            onClick={() => handleEdit(row)}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
          <button
            className={styles.deleteBtn}
            title={row.isActive ? "Deactivate" : "Activate"}
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this tier?`)) {
                statusMutation.mutate({ id, currentStatus: row.isActive });
              }
            }}
          >
            {row.isActive ? (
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

  if (view === "detail" && selectedTier) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div
            style={{
              display: "flex",
              gap: "15px",
              alignItems: "center",
              marginBottom: "20px",
            }}
          >
            <button
              onClick={handleBackToList}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                padding: "8px 12px",
                background: "#f4f7fe",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                color: "#1b2559",
                fontWeight: 600,
              }}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>Tier Detail</h2>
          </div>

          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Details</span>
          </div>

          <div className={locationStyles.detailsContentWrapper}>
            <div
              className={locationStyles.detailsGridContainer}
              style={{
                padding: "0 25px",
                border: "none",
                background: "transparent",
                boxShadow: "none",
              }}
            >
              {[
                { label: "Tier Name", key: "name", value: selectedTier.name },
                { label: "Tier Reference", key: "tierReference", value: selectedTier.tierReference },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          <input
                            className={locationStyles.inlineInput}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                            onKeyDown={(e) => e.key === "Enter" && handleInlineUpdate(field.key)}
                          />
                          <Check
                            size={16}
                            className={locationStyles.saveIcon}
                            onClick={() => handleInlineUpdate(field.key)}
                          />
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => setEditingField(null)}
                          />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          <span className={locationStyles.fieldValue}>
                            {field.value || "---"}
                          </span>
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(selectedTier[field.key]);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Tiers..." />}

      <div className={styles.tableHeaderSection}>
        <h2 className={styles.tableTitle}>Tier Management</h2>

        <div className={styles.rightActions}>
          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Search tiers..."
              className={styles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
            />
          </div>

          <button className={styles.ghostBtn} onClick={handleExport}>
            <Download size={16} /> Export
          </button>

          <div className={styles.relative}>
            <button
              className={styles.ghostBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={16} /> Settings
            </button>

            {showColManager && (
              <>
                <div
                  className={styles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />
                <div className={styles.colDropdown}>
                  <div className={styles.dropdownHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={styles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={styles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={styles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(key)
                                ? prev.filter((k) => k !== key)
                                : [...prev, key]
                            )
                          }
                        />
                        {MASTER_COLUMN_CONFIGS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            className={styles.primaryBtn}
            onClick={() => {
              setSelectedTier(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={12} /> Add Tier
          </button>
        </div>
      </div>

      <div className={usersStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatusFilter === s ? usersStyles.tabActive : usersStyles.tab}
            onClick={() => {
              setActiveStatusFilter(s);
              setCurrentPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={styles.tableCard}>
        <Table
          columns={dynamicColumns}
          data={tiers}
          sortConfig={sortConfig}
          onSort={(key) =>
            setSortConfig((prev) => ({
              key,
              direction:
                prev.key === key && prev.direction === "asc" ? "desc" : "asc",
            }))
          }
        />
      </div>

      {tiers.length > 10 && (
        <div className={styles.paginationStickyBar}>
          {/* Pagination UI logic here if needed */}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedTier(null);
        }}
        title={selectedTier ? "Update Tier" : "Add New Tier"}
      >
        <TierForm
          editData={selectedTier}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedTier(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["tiers"])}
        />
      </Modal>
    </div>
  );
};

export default ManageTier;
