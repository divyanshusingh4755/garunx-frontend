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
  Upload,
} from "lucide-react";
import {
  fetchAllStates,
  updateState,
  toggleStateStatus,
  uploadLocationImage,
} from "../../../services/locationServices";
import usersStyles from "../../Users/users.module.css";
import { exportToCSV } from "../../../utils/exportUtils";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import StateForm from "./StateForm";
import RichTextEditor from "../../../components/UI/RichTextEditor";
import Pagination from "../../../components/UI/Pagination/Pagination";
import styles from "./addState.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "IMG", key: "image", width: "80px", minWidth: "80px" },
  state: { header: "State Name", key: "state", sortable: true },
  gstCode: { header: "GST Code", key: "gstCode", sortable: true },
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
  const [activeStatus, setActiveStatus] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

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
    key: "name",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "state",
    "gstCode",
    "country",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  // NOTE: Backend uses 'isActive' not 'status', and sortBy must use actual field names
  const { data, isLoading, isError } = useQuery({
    queryKey: ["states", appliedFilters, sortConfig, activeStatus],
    queryFn: () =>
      fetchAllStates({
        // Map state filter to search param if provided
        searchTerm: appliedFilters.state || appliedFilters.searchTerm || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        // Backend uses 'isActive' param, not 'status'
        isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      }),
  });

  const states = useMemo(() => {
    // fetchAllStates already returns a normalized array directly
    const list = Array.isArray(data) ? data : (data?.data || []);
    if (!Array.isArray(list)) return [];
    // Backend-side filtering by isActive is done via params
    // but client-side filter as fallback
    if (activeStatus === "Active") {
      return list.filter((s) => s.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((s) => s.isActive === false);
    }
    return list;
  }, [data, activeStatus]);

  const totalPages = Math.ceil(states.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return states.slice(startIndex, startIndex + itemsPerPage);
  }, [states, currentPage]);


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
      ...selectedState,
      state: key === "state" ? editValue : selectedState.state,
      country: key === "country" ? editValue : selectedState.country || "India",
      description: key === "description" ? editValue : selectedState.description,
      gstCode: key === "gstCode" ? editValue : selectedState.gstCode,
    };
    updateMutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url && selectedState) {
        updateMutation.mutate({
          ...selectedState,
          image: url,
        });
      }
    } catch (err) {
      console.error("Image update failed:", err);
    }
  };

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
  }, [visibleKeys, statusMutation]);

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
            {
              label: "GST Code",
              key: "gstCode",
              value: selectedState.gstCode,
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
                        <div style={{ flex: 1, marginRight: '10px', background: '#fff' }}>
                          <RichTextEditor
                            value={editValue}
                            onChange={(val) => setEditValue(val)}
                          />
                        </div>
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
                        style={field.key === "description" ? { marginTop: "10px" } : {}}
                      />
                      <X
                        size={18}
                        className={styles.cancelIcon}
                        onClick={() => setEditingField(null)}
                        style={field.key === "description" ? { marginTop: "10px" } : {}}
                      />
                    </div>
                  ) : (
                    <>
                      {field.key === "description" ? (
                        <div 
                          className={styles.fieldValue} 
                          dangerouslySetInnerHTML={{ __html: field.value || "N/A" }} 
                          style={{ flex: 1 }}
                        />
                      ) : (
                        <span className={styles.fieldValue}>
                          {field.value || "N/A"}
                        </span>
                      )}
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
              <div className={styles.fieldValueWrapper}>
                <div 
                  className={styles.detailImageContainer} 
                  onClick={() => document.getElementById("stateDetailImageInput").click()}
                >
                  {selectedState?.image ? (
                    <div className={styles.detailImageWrapper}>
                      <img
                        src={selectedState.image}
                        alt="State Preview"
                        className={styles.detailPreviewImg}
                      />
                      <div className={styles.imageEditOverlay}>
                        <Upload size={20} />
                        <span>Change Image</span>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.detailImageFallback}>
                      <Tag size={48} color="#a3aed0" />
                      <span>Upload Image</span>
                    </div>
                  )}
                  <input id="stateDetailImageInput" type="file" hidden accept="image/*" onChange={handleImageUpdate} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading States..." />}
      {isError && (
        <div style={{ padding: "16px", background: "#fef2f2", color: "#dc2626", borderRadius: "8px", margin: "16px", border: "1px solid #fecaca" }}>
          ⚠️ Failed to load states. Please check your connection and try again.
        </div>
      )}

      <div className={commonStyles.header}>
        <h2 className={commonStyles.title}>State Management</h2>

        <div className={commonStyles.actions}>
          {/* Search Bar grouped with buttons */}
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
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

          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={16} /> Filter
              {(appliedFilters.state || appliedFilters.searchTerm) && (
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
                    <span>Filter States</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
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
                  <div className={commonStyles.popupFooter}>
                    <button
                      className={commonStyles.resetBtn}
                      onClick={handleResetFilters}
                    >
                      Reset
                    </button>
                    <button
                      className={commonStyles.applyBtn}
                      onClick={handleApplyFilters}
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
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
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
            className={commonStyles.primaryBtn}
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={16} /> Add State
          </button>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {["All", "Active", "Inactive"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table
          columns={dynamicColumns}
          data={paginatedData}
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
        {totalPages >= 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={states.length}
            onPageChange={setCurrentPage}
            itemName="states"
          />
        )}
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
