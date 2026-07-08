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
  AlertTriangle,
  CheckCircle,
  Loader2,
} from "lucide-react";
import {
  fetchAllCities,
  fetchAllStates,
  updateCity,
  toggleCityStatus,
  updateCityStatusAPI,
} from "../../../services/locationServices";
import usersStyles from "../../Users/users.module.css";
import { exportToCSV } from "../../../utils/exportUtils";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import CityForm from "./CityForm";
import styles from "./addCity.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  image: { header: "IMG", key: "image", width: "80px", minWidth: "80px" },
  city: { header: "City Name", key: "city", sortable: true },
  _id: { header: "ID", key: "_id" },
  state: { header: "State", key: "state", sortable: true },
  description: { header: "Description", key: "description" },
  status: { header: "Status", key: "status" },
};

const AddCity = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedCity, setSelectedState] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    city: "",
    state: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    city: "",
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
    const reset = { searchTerm: "", city: "", state: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "city",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "city",
    "state",
    "description",
    "status",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [cityToDeactivate, setCityToDeactivate] = useState(null);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);

  // --- Fetch Data ---
  const { data: cities, isLoading } = useQuery({
    queryKey: ["cities", appliedFilters, sortConfig, activeStatus],
    queryFn: () =>
      fetchAllCities({
        // Map city filter to search param if provided
        searchTerm: appliedFilters.city || appliedFilters.searchTerm || undefined,
        state: appliedFilters.state || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        status: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      }),
  });

  // Fetch states for filter dropdown
  const { data: statesList = [] } = useQuery({
    queryKey: ["allStates"],
    queryFn: fetchAllStates,
  });

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      updateCity(selectedCity._id?.$oid || selectedCity._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["cities"]);
      const newData = updatedData.data || updatedData;
      setSelectedState(newData);
      setEditingField(null);
    },
  });

  const filteredData = useMemo(() => {
    const list = cities?.data || cities || [];
    if (!Array.isArray(list)) return [];
    if (activeStatus === "Active") {
      return list.filter((c) => c.status !== false && c.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((c) => c.status === false || c.isActive === false);
    }
    return list;
  }, [cities, activeStatus]);

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => toggleCityStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["cities"]);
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
    const dataToExport = cities || [];
    exportToCSV(dataToExport, "Cities_Report", visibleKeys);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      state: key === "state" ? editValue : selectedCity.state,
      city: key === "city" ? editValue : selectedCity.city,
      description: key === "description" ? editValue : selectedCity.description,
      image: selectedCity.image,
    };
    updateMutation.mutate(payload);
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
      } else if (key === "city") {
        config.render = (row) => (
          <span
            className={styles.locationNameLink}
            onClick={() => handleEdit(row)}
          >
            {row.city}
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
            title={row.status !== false ? "Deactivate" : "Activate"}
            onClick={async () => {
              const cityId = row._id?.$oid || row._id;
              const isRowActive = row.status !== false && row.isActive !== false;
              
              if (isRowActive) {
                // Deactivating -> Needs diagnosis first
                setCityToDeactivate(row);
                setIsCheckingDiagnosis(true);
                try {
                  const res = await updateCityStatusAPI(cityId, { status: false, isActive: false, confirmed: false }, true);
                  setDiagnosisData(res.data || res);
                  setDiagnosisModalOpen(true);
                } catch (err) {
                  console.error("Diagnosis failed", err);
                } finally {
                  setIsCheckingDiagnosis(false);
                }
              } else {
                // Activating -> Direct confirm
                if (window.confirm("Are you sure you want to activate this city?")) {
                  // Direct activate without diagnosis
                  const activateMutation = async () => {
                    await updateCityStatusAPI(cityId, { status: true, isActive: true, confirmed: true }, false);
                    queryClient.invalidateQueries(["cities"]);
                  };
                  activateMutation();
                }
              }
            }}
            disabled={isCheckingDiagnosis && cityToDeactivate && (cityToDeactivate._id?.$oid || cityToDeactivate._id) === (row._id?.$oid || row._id)}
          >
            {isCheckingDiagnosis && cityToDeactivate && (cityToDeactivate._id?.$oid || cityToDeactivate._id) === (row._id?.$oid || row._id) ? (
              <Loader2 className={usersStyles.spin} size={16} color="#dc2626" />
            ) : row.status !== false && row.isActive !== false ? (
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

  if (view === "detail" && selectedCity) {
    return (
      <div className={styles.container}>
        <div className={styles.tableHeaderSection}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button className={styles.ghostBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={styles.tableTitle}>City Details</h2>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Details Overview</span>
        </div>

        <div className={styles.detailViewContainer}>
          {[
            { label: "City Name", key: "city", value: selectedCity.city },
            { label: "State", key: "state", value: selectedCity.state },
            {
              label: "Description",
              key: "description",
              value: selectedCity.description,
            },
          ].map((field) => (
            <div key={field.key} className={styles.detailRow}>
              <div className={styles.inlineRowWrapper}>
                <label className={styles.fieldLabel}>{field.label}</label>
                <div className={styles.fieldValueWrapper}>
                  {editingField === field.key ? (
                    <div className={styles.editInputGroup}>
                      {field.key === "state" ? (
                        <select
                          className={styles.inlineSelect}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        >
                          <option value="">Select State</option>
                          {statesList.map((s) => (
                            <option key={s._id} value={s.state}>
                              {s.state}
                            </option>
                          ))}
                        </select>
                      ) : field.key === "description" ? (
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
                  src={selectedCity.image}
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
        <h2 className={styles.tableTitle}>City Management</h2>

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
              {(appliedFilters.city || appliedFilters.searchTerm || appliedFilters.state) && (
                <span
                  style={{
                    width: "8px",
                    height: "8px",
                    background: "#ee5d50",
                    borderRadius: "50%",
                    position: "absolute",
                    top: "6px",
                    right: "6px",
                    border: "2px solid #fff"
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
                    <span>Filter Cities</span>
                    <X
                      size={16}
                      className={styles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={styles.popupBody}>
                    <div className={styles.inputBox}>
                      <label>City Name</label>
                      <input
                        placeholder="Filter by city"
                        value={tempFilters.city}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, city: e.target.value })
                        }
                      />
                    </div>
                    <div className={styles.inputBox}>
                      <label>State</label>
                      <select
                        value={tempFilters.state}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, state: e.target.value })
                        }
                      >
                        <option value="">All States</option>
                        {statesList.map((s) => (
                          <option key={s._id} value={s.state}>
                            {s.state}
                          </option>
                        ))}
                      </select>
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
            <Plus size={12} /> Add City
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
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={styles.tableCard}>
        <Table
          columns={dynamicColumns}
          data={filteredData}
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
        title="Add New City"
      >
        <CityForm
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => queryClient.invalidateQueries(["cities"])}
        />
      </Modal>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && cityToDeactivate && (
        <Modal
          isOpen={diagnosisModalOpen}
          onClose={() => setDiagnosisModalOpen(false)}
          title="Deactivation Impact Analysis"
        >
          <div style={{ padding: "16px 24px", maxWidth: "650px", width: "100%" }}>
            <div style={{ display: "flex", gap: "16px", marginBottom: "20px", alignItems: "flex-start", background: "#fef2f2", padding: "16px", borderRadius: "12px", border: "1px solid #fee2e2" }}>
              <div style={{ background: "#fee2e2", padding: "10px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <AlertTriangle size={24} color="#ef4444" />
              </div>
              <div>
                <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                  Warning: Action Required
                </h3>
                <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                  Deactivating this city will affect other dependent records. Please review the impact below.
                </p>
              </div>
            </div>
            
            <div style={{ background: "#f8fafc", padding: "20px", borderRadius: "12px", marginBottom: "24px", border: "1px solid #e2e8f0", maxHeight: "400px", overflowY: "auto" }}>
              <h4 style={{ fontSize: "15px", fontWeight: 600, color: "#334155", marginBottom: "16px", paddingBottom: "10px", borderBottom: "1px solid #e2e8f0" }}>
                Dependency Impact Analysis
              </h4>
              
              {diagnosisData ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {Object.entries(diagnosisData)
                    .filter(([k]) => k !== 'success' && k !== 'message' && k !== 'status')
                    .map(([key, val]) => {
                      const lowerKey = key.toLowerCase();
                      if (lowerKey.includes("count")) return null;
                      
                      const renderItem = (item) => {
                        if (typeof item === 'string' || typeof item === 'number') return item;
                        if (typeof item === 'object' && item !== null) {
                          return item.name || item.title || item.firstName || item.serviceName || item.packageName || item.tierName || item.city || item.location || item._id || JSON.stringify(item);
                        }
                        return String(item);
                      };

                      let hasContent = false;
                      if (Array.isArray(val)) {
                         hasContent = val.length > 0;
                      } else if (typeof val === 'object' && val !== null) {
                         const objEntries = Object.entries(val).filter(([subKey]) => !subKey.toLowerCase().includes("count"));
                         hasContent = objEntries.some(([subKey, subVal]) => {
                           if (Array.isArray(subVal)) return subVal.length > 0;
                           return !!subVal;
                         });
                      }
                      if (!hasContent) return null;

                      return (
                    <div key={key} style={{ background: "#fff", padding: "12px 16px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
                      <div style={{ fontWeight: 600, color: "#475569", textTransform: "capitalize", marginBottom: Array.isArray(val) || typeof val === 'object' ? "8px" : "0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                        {!Array.isArray(val) && typeof val !== 'object' && (
                           <span style={{ color: "#ef4444", fontWeight: 700, background: "#fef2f2", padding: "2px 8px", borderRadius: "12px", fontSize: "13px" }}>{String(val)}</span>
                        )}
                      </div>
                      
                      {(Array.isArray(val) || typeof val === 'object') && val !== null && (
                        <div style={{ padding: "10px", background: "#f1f5f9", borderRadius: "6px", fontSize: "13px", color: "#334155" }}>
                           {Array.isArray(val) ? (
                             val.length > 0 ? (
                               <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                 {val.map((item, i) => (
                                   <li key={i} style={{ marginBottom: "4px", wordBreak: "break-word" }}>{renderItem(item)}</li>
                                 ))}
                               </ul>
                             ) : (
                               <span style={{ color: "#94a3b8", fontStyle: "italic" }}>None</span>
                             )
                           ) : (
                             <ul style={{ margin: 0, paddingLeft: "16px" }}>
                               {Object.entries(val).map(([subKey, subVal]) => {
                                 const lk = subKey.toLowerCase();
                                 if (lk.includes("count")) return null;
                                 
                                 if (Array.isArray(subVal)) {
                                   if (subVal.length === 0) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <ul style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}>
                                          {subVal.map((item, i) => (
                                            <li key={i} style={{ marginBottom: "4px", wordBreak: "break-word" }}>{renderItem(item)}</li>
                                          ))}
                                        </ul>
                                     </li>
                                   );
                                 } else {
                                   if (!subVal) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <span style={{marginLeft: "8px", wordBreak: "break-word"}}>{renderItem(subVal)}</span>
                                     </li>
                                   );
                                 }
                               }).filter(Boolean)}
                               {Object.keys(val).length === 0 && <li style={{ color: "#94a3b8", fontStyle: "italic", listStyle: "none" }}>None</li>}
                             </ul>
                           )}
                        </div>
                      )}
                    </div>
                  );
                 })}
                  {Object.keys(diagnosisData).filter(k => k !== 'success' && k !== 'message' && k !== 'status').length === 0 && (
                    <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                      <CheckCircle size={32} color="#10b981" style={{ marginBottom: "8px" }} />
                      <p style={{ margin: 0 }}>No dependencies found. Safe to deactivate.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                  <Loader2 className={usersStyles.spin} size={24} style={{ margin: "0 auto 10px", color: "#1089CB" }} />
                  <p>Loading impact data...</p>
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
              <button
                className={usersStyles.secondaryBtn}
                onClick={() => setDiagnosisModalOpen(false)}
                style={{ padding: "8px 24px" }}
              >
                Cancel
              </button>
              <button
                className={usersStyles.addNewBtn}
                style={{ 
                  background: "#dc2626", 
                  color: "white", 
                  padding: "8px 24px",
                  borderRadius: "6px",
                  fontWeight: "500",
                  transition: "background 0.2s",
                  border: "none",
                  outline: "none",
                  cursor: "pointer"
                }}
                disabled={!diagnosisData || statusMutation.isPending}
                onClick={async () => {
                  const cId = cityToDeactivate._id?.$oid || cityToDeactivate._id;
                  try {
                    await updateCityStatusAPI(cId, { status: false, isActive: false, confirmed: true }, false);
                    queryClient.invalidateQueries(["cities"]);
                    setDiagnosisModalOpen(false);
                  } catch (err) {
                    console.error("Deactivation failed", err);
                  }
                }}
              >
                {statusMutation.isPending || isCheckingDiagnosis ? <Loader2 size={18} className={usersStyles.spin} /> : "Proceed with Deactivation"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AddCity;
