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
  Check,
  ArrowLeft,
  Settings2,
  Tag,
  UserCheck,
} from "lucide-react";
import {
  fetchAllStates,
  removeState,
  updateState,
  toggleStateStatus,
} from "../../../services/locationServices";
import usersStyles from "../../Users/users.module.css";
import { exportToCSV } from "../../../utils/exportUtils";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import StateForm from "./StateForm";
import styles from "./addState.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "IMG", key: "image", width: "80px", minWidth: "80px" },
  state: { header: "State Name", key: "state", sortable: true },
  _id: { header: "ID", key: "_id" },
  country: { header: "Country", key: "country", sortable: true },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const AddState = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedState, setSelectedState] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    state: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    state: "",
  });

  // Debounce Search Logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (prev.searchTerm === quickSearch) return prev;
        return { ...prev, searchTerm: quickSearch };
      });
      setTempFilters((prev) => {
        if (prev.searchTerm === quickSearch) return prev;
        return { ...prev, searchTerm: quickSearch };
      });
    }, 800);

    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    if (quickSearch !== tempFilters.searchTerm) {
      setQuickSearch(tempFilters.searchTerm);
    }
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { searchTerm: "", state: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setShowFilters(false);
  };
  const [sortConfig, setSortConfig] = useState({
    key: "state",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "state",
    "country",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  const { data, isLoading } = useQuery({
    queryKey: ["states", appliedFilters, sortConfig, activeStatus],
    queryFn: () =>
      fetchAllStates({
        // Map state filter to search param if provided
        searchTerm: appliedFilters.state || appliedFilters.searchTerm || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        status: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      }),
  });

  const states = useMemo(() => {
    const list = data?.data || data || [];
    if (!Array.isArray(list)) return [];
    if (activeStatus === "Active") {
      return list.filter((s) => s.status !== false && s.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((s) => s.status === false || s.isActive === false);
    }
    return list;
  }, [data, activeStatus]);

  const deleteMutation = useMutation({
    mutationFn: removeState,
    onSuccess: () => queryClient.invalidateQueries(["states"]),
  });

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      updateState(selectedState._id?.$oid || selectedState._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["states"]);
      const newData = updatedData.data || updatedData;
      setSelectedState(newData);
      setEditingField(null);
      // Redundant toast removed: toast.success("State updated successfully!");
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Update failed");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleStateStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["states"]);
    },
  });

  // Handlers
  const handleEdit = (item) => {
    setSelectedState(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedState(null);
    setEditingField(null);
  };

  const handleExport = () => {
    const dataToExport = states || [];
    exportToCSV(dataToExport, "States_Report", visibleKeys);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      state: key === "state" ? editValue : selectedState.state,
      country: key === "country" ? editValue : selectedState.country || "India",
      description:
        key === "description" ? editValue : selectedState.description,
      image: selectedState.image,
    };
    updateMutation.mutate(payload);
  };

  const filteredData = useMemo(() => {
    return Array.isArray(states) ? states : [];
  }, [states]);

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "image") {
        config.render = (row) => (
          <div className={styles.tableImgContainer}>
            {row.image ? (
              <img src={row.image} alt="" className={styles.tableImg} />
            ) : (
              <Tag size={18} color="#A3AED0" />
            )}
          </div>
        );
      } else if (key === "_id") {
        config.render = (row) => (
          <span style={{ fontSize: "12px", color: "#707eae" }}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "state") {
        config.render = (row) => (
          <span
            className={styles.locationNameLink}
            onClick={() => handleEdit(row)}
          >
            {row.state}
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
          const isRowActive = row.status !== false && row.isActive !== false;
          return (
            <span className={isRowActive ? usersStyles.statusActive : usersStyles.statusInactive}>
              {isRowActive ? "Active" : "Inactive"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    // Always add Actions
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
            title={row.status !== false && row.isActive !== false ? "Deactivate" : "Activate"}
            onClick={() => {
              const stateId = row._id?.$oid || row._id;
              const isRowActive = row.status !== false && row.isActive !== false;
              if (
                window.confirm(`Are you sure you want to ${isRowActive ? 'deactivate' : 'activate'} this state?`)
              ) {
                statusMutation.mutate({ id: stateId, currentStatus: isRowActive });
              }
            }}
          >
            {row.status !== false && row.isActive !== false ? (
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
  }, [visibleKeys, deleteMutation]);

  if (view === "detail" && selectedState) {
    return (
      <div className={styles.container}>
        <div className={styles.tableHeaderSection}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button className={styles.ghostBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={styles.tableTitle}>State Details</h2>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Details Overview</span>
        </div>

        <div className={styles.detailViewContainer}>
          {[
            { label: "State Name", key: "state", value: selectedState.state },
            {
              label: "Country",
              key: "country",
              value: selectedState.country || "India",
            },
            {
              label: "Description",
              key: "description",
              value: selectedState.description,
            },
          ].map((field) => (
            <div key={field.key} className={styles.detailRow}>
              <div className={styles.inlineRowWrapper}>
                <label className={styles.fieldLabel}>{field.label}</label>
                <div className={styles.fieldValueWrapper}>
                  {editingField === field.key ? (
                    <div className={styles.editInputGroup}>
                      {field.key === "description" ? (
                        <textarea
                          className={styles.inlineInput}
                          style={{ height: "80px", resize: "none" }}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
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
                      <span className={styles.fieldValue}>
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

          <div className={styles.detailRow} style={{ gridColumn: "1 / span 2", borderBottom: 'none' }}>
            <div className={styles.inlineRowWrapper} style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <label className={styles.fieldLabel} style={{ marginBottom: "12px" }}>Preview Image</label>
              <div className={styles.fieldValueWrapper} style={{ width: "100%", maxWidth: "400px", display: 'flex', justifyContent: 'flex-start' }}>
                <img
                  src={selectedState.image}
                  alt="Preview"
                  style={{
                    width: "100%",
                    height: "200px",
                    objectFit: "contain",
                    borderRadius: "12px",
                    background: "#f8f9ff",
                    border: "1px solid #e0e5f2",
                    padding: "10px"
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Users..." />}

      <div className={styles.tableHeaderSection}>
        <h2 className={styles.tableTitle}>State Management</h2>

        <div className={styles.rightActions}>
          {/* Search Bar grouped with buttons */}
          <div className={styles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={styles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                  setTempFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                }
              }}
            />
          </div>

          <div className={styles.relative}>
            <button
              className={styles.ghostBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={16} /> Filter
              {(appliedFilters.state || appliedFilters.searchTerm) && (
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    background: "#ee5d50",
                    borderRadius: "50%",
                    position: "absolute",
                    top: "8px",
                    right: "8px",
                  }}
                ></span>
              )}
            </button>

            {showFilters && (
              <>
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9998,
                    background: "transparent",
                  }}
                  onClick={() => setShowFilters(false)}
                />
                <div className={styles.filterPopup}>
                  <div className={styles.popupHeader}>
                    <span>Filter States</span>
                    <X
                      size={16}
                      className={styles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={styles.popupBody}>
                    <div className={styles.inputBox}>
                      <label>State Name</label>
                      <input
                        placeholder="Filter by state"
                        value={tempFilters.state}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, state: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className={styles.popupFooter}>
                    <button
                      className={styles.resetBtn}
                      onClick={handleResetFilters}
                    >
                      Reset
                    </button>
                    <button
                      className={styles.applyBtn}
                      onClick={handleApplyFilters}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={styles.ghostBtn} onClick={handleExport}>
            <Download size={16} /> Export
          </button>

          {/* Column Manager */}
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
                  style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9998,
                    background: "transparent",
                  }}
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
                          onChange={() => toggleColumn(key)}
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
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={12} /> Add State
          </button>
        </div>
      </div>

      <div className={usersStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab}
            onClick={() => {
              setActiveStatus(s);
              // setPage(1); // AddState doesn't have pagination state yet, but good to have if added
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={styles.tableCard}>
        <Table
          columns={dynamicColumns}
          data={states}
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

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New State"
      >
        <StateForm
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => queryClient.invalidateQueries(["states"])}
        />
      </Modal>
    </div>
  );
};

export default AddState;
