import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchLocations,
  removeLocation,
  toggleLocationStatus,
  updateLocationStatusAPI
} from "../../services/locationServices";
import usersStyles from "../Users/users.module.css";
import { exportToCSV } from "../../utils/exportUtils";
import { useNavigate, Link } from "react-router-dom";
import {
  Plus,
  Search,
  Download,
  Filter,
  X,
  Settings2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  AlertTriangle,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import AddLocation from "./Location";
import styles from "./locationList.module.css";
import commonStyles from "../../styles/manageLayout.module.css";

const getRowId = (r) => {
  if (!r) return null;
  const rawId = r.id || r._id;
  return typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
};

const MASTER_COLUMN_CONFIGS = {
  name: { 
    header: "Name", 
    key: "name", 
    sortable: true, 
    width: "200px", 
    minWidth: "150px",
    render: (row) => (
      <div 
        style={{ 
          whiteSpace: "nowrap", 
          overflow: "hidden", 
          textOverflow: "ellipsis", 
          maxWidth: "200px" 
        }} 
        title={row.name}
      >
        {row.name}
      </div>
    )
  },
  _id: { header: "ID", key: "_id", width: "100px" },
  fullAddress: { 
    header: "Address", 
    key: "fullAddress", 
    width: "300px", 
    minWidth: "200px",
    render: (row) => (
      <div 
        style={{ 
          whiteSpace: "nowrap", 
          overflow: "hidden", 
          textOverflow: "ellipsis", 
          maxWidth: "300px" 
        }} 
        title={row.fullAddress}
      >
        {row.fullAddress}
      </div>
    )
  },
  pincode: { header: "Pincode", key: "pincode", width: "100px" },
  city: { 
    header: "City", 
    key: "city", 
    width: "200px", 
    render: (row) => (
      <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "200px" }} title={row.city}>
        {row.city}
      </div>
    )
  },
  state: { 
    header: "State", 
    key: "state", 
    width: "200px",
    render: (row) => (
      <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "200px" }} title={row.state}>
        {row.state}
      </div>
    )
  },
  status: { header: "Status", key: "status", width: "120px" },
};

const LocationList = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeStatus, setActiveStatus] = useState("All");

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [locationToDeactivate, setLocationToDeactivate] = useState(null);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "fullAddress",
    "pincode",
    "city",
    "state",
    "status",
  ]);
  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // API Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    cityFilter: "",
    pincodeFilter: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    cityFilter: "",
    pincodeFilter: "",
  });

  // --- Step 2: useQuery Update Karein ---
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["locations", appliedFilters, sortConfig, currentPage, activeStatus],
    queryFn: () =>
      fetchLocations({
        searchTerm: appliedFilters.searchTerm || undefined,
        city: appliedFilters.cityFilter || undefined,
        pincode: appliedFilters.pincodeFilter || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        page: currentPage,
        limit: 10,
        status:
          activeStatus === "Active"
            ? true
            : activeStatus === "Inactive"
              ? false
              : undefined,
      }),
    keepPreviousData: true,
  });

  const totalPages = data?.totalPages || 1; // API se total pages nikaalein

  const locations = useMemo(() => {
    const list = data?.data || data || [];
    if (!Array.isArray(list)) return [];
    if (activeStatus === "Active") {
      return list.filter((l) => l.status !== false && l.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((l) => l.status === false || l.isActive === false);
    }
    return list;
  }, [data, activeStatus]);

  const deleteMutation = useMutation({
    mutationFn: (id) => removeLocation(id),
    onSuccess: () => queryClient.invalidateQueries(["locations"]),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateLocationStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries(["locations"]);
      setDiagnosisModalOpen(false);
    },
  });

  const handleToggleStatus = async (row) => {
    const rawId = row.id || row._id;
    const locId = typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
    const isRowActive = row.status !== false && row.isActive !== false;

    if (isRowActive) {
      // Deactivating -> Needs diagnosis first
      try {
        setLocationToDeactivate(row);
        setIsCheckingDiagnosis(true);
        const res = await updateLocationStatusAPI(locId, { status: false, isActive: false, confirmed: false }, true);
        setDiagnosisData(res.data || res);
        setDiagnosisModalOpen(true);
      } catch (err) {
        console.error("Diagnosis failed", err);
      } finally {
        setIsCheckingDiagnosis(false);
      }
    } else {
      // Activating -> direct confirmation
      if (window.confirm("Are you sure you want to activate this location?")) {
        statusMutation.mutate({ id: locId, payload: { status: true, isActive: true, confirmed: true } });
      }
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (prev.searchTerm === quickSearch) return prev;
        return { ...prev, searchTerm: quickSearch };
      });
      setCurrentPage(1);
    }, 800);
    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  const handleApplyFilters = () => {
    setAppliedFilters((prev) => ({
      ...prev,
      cityFilter: tempFilters.cityFilter,
      pincodeFilter: tempFilters.pincodeFilter,
    }));
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    setTempFilters({ cityFilter: "", pincodeFilter: "" });
    setAppliedFilters((prev) => ({
      ...prev,
      cityFilter: "",
      pincodeFilter: "",
    }));
    setQuickSearch("");
    setCurrentPage(1);
    setShowFilters(false);
  };

  // Handlers
  const updateSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleExport = () => {
    // Agar locations API response hai, toh data extract karein (e.g., locations.data)
    const dataToExport = locations?.data || locations;

    // visibleKeys wahi array hai jo aapne Settings ya Table ke liye rakha hai
    exportToCSV(dataToExport, "Locations_Report", visibleKeys);
  };

  // Memoized Dynamic Columns
  const dynamicColumns = useMemo(() => {
    // 1. Pehle Select Checkbox column (Hamesha rahega)
    const cols = [
      {
        render: () => <input type="checkbox" className={styles.tableCheck} />,
        width: "40px",
      },
    ];

    // 2. Visible Keys ke basis par columns add karein
    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return; // Skip if not visible

      // Master config se uthao ya fallback banao
      const config = MASTER_COLUMN_CONFIGS[key]
        ? { ...MASTER_COLUMN_CONFIGS[key] }
        : { header: key.toUpperCase(), key: key };

      // Custom Renders check karein
      if (key === "name") {
        config.render = (row) => {
          return (
            <span
              className={styles.locationNameLink}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // Extremely aggressive ID extraction
                const rawId = row.id || row._id;
                const finalId = typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
                
                if (finalId && finalId !== "[object Object]") {
                  window.location.href = `/location/${finalId}`;
                } else {
                  alert(`ID Error! row.id: ${row.id}, row._id: ${JSON.stringify(row._id)}`);
                }
              }}
            >
              {row.name || "N/A"}
            </span>
          );
        };
      } else if (key === "_id") {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {(row.id || row._id?.$oid || row._id || "").toString().slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span>
            {row.createdAt
              ? new Date(row.createdAt).toLocaleDateString("en-GB")
              : "N/A"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isRowActive = row.status !== false && row.isActive !== false;
          return (
            <span
              className={
                isRowActive
                  ? usersStyles.statusActive
                  : usersStyles.statusInactive
              }
            >
              {isRowActive ? "Active" : "Inactive"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    // 3. Last mein Actions column (Hamesha rahega)
    cols.push({
      header: "Actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.deleteBtn}
            title={row.status !== false ? "Deactivate" : "Activate"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleToggleStatus(row);
            }}
            disabled={isCheckingDiagnosis && locationToDeactivate && getRowId(locationToDeactivate) === getRowId(row)}
          >
            {isCheckingDiagnosis && locationToDeactivate && getRowId(locationToDeactivate) === getRowId(row) ? (
              <Loader2 size={16} className="gx-spin" color="#ee5d50" />
            ) : row.status !== false && row.isActive !== false ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      ),
    });

    return cols;
  }, [visibleKeys, navigate, deleteMutation, statusMutation]); // 👈 visibleKeys yahan hona MUST hai

  return (
    <div className={commonStyles.pageContainer}>
      {isLoading && <Loader fullPage={true} text="Loading Users..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Location</h1>

        <div className={commonStyles.actions}>
          {/* Search Bar grouped with buttons */}
          <div className={commonStyles.searchContainer}>
            {/* <Search size={18} color="#707eae" /> */}
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setAppliedFilters((prev) => ({ ...prev, searchTerm: quickSearch }));
                    setCurrentPage(1);
                  }
                }}
              />
            </div>

            {/* Filter Button Component */}
          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={16} /> Filter
              {(appliedFilters.status ||
                appliedFilters.searchTerm) && (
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
                    <span>Advanced Filters</span>
                    <X
                      size={14}
                      onClick={() => setShowFilters(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Status</label>
                      <input
                        placeholder="e.g. ACTIVE, INACTIVE"
                        value={tempFilters.status}
                        onChange={(e) =>
                          setTempFilters({
                            ...tempFilters,
                            status: e.target.value,
                          })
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

          {/* 3. Export Button */}
          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          {/* 4. Column Manager with Outside Click */}
          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>

            {showColManager && (
              <>
                {/* Invisible Overlay for Outside Click */}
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
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(key)
                                ? prev.filter((k) => k !== key)
                                : [...prev, key],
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

          {/* 5. Add New Location Button */}
          <button
            className={commonStyles.primaryBtn}
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={16} /> Add Location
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
              setCurrentPage(1);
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
            data={locations}
            sortConfig={sortConfig}
            onSort={updateSort}
          />
        </div>
      </div>
      {/* --- Step 3: Pagination UI Add Karein --- */}
      {/* 👇 Condition: Jab locations 10 se zyada honge tabhi ye bar dikhegi */}
      {totalPages > 1 && (
        <div className={styles.paginationStickyBar}>
          <div className={styles.paginationInfo}>
            Showing <b>{locations.length}</b> locations
          </div>

          <div className={styles.paginationControls}>
            {/* PREVIOUS BUTTON */}
            <button
              className={styles.pageBtn}
              onClick={() => {
                setCurrentPage((prev) => Math.max(prev - 1, 1));
                window.scrollTo(0, 0);
              }}
              disabled={currentPage === 1}
              title="Previous Page"
            >
              <ChevronLeft size={18} />
            </button>

            <span className={styles.pageNumber}>
              Page <b>{currentPage}</b> of <b>{totalPages}</b>
            </span>

            {/* NEXT BUTTON */}
            <button
              className={styles.pageBtn}
              onClick={() => {
                setCurrentPage((prev) => Math.min(prev + 1, totalPages));
                window.scrollTo(0, 0);
              }}
              disabled={currentPage === totalPages}
              title="Next Page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
      {diagnosisModalOpen && locationToDeactivate && (
        <Modal
          isOpen={true}
          onClose={() => setDiagnosisModalOpen(false)}
          title="Deactivate Location Confirmation"
        >
          <div style={{ padding: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px", background: "#fef2f2", padding: "16px", borderRadius: "10px", border: "1px solid #fecaca" }}>
              <div style={{ background: "#fee2e2", padding: "8px", borderRadius: "50%" }}>
                <AlertTriangle size={24} color="#ef4444" />
              </div>
              <div>
                <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                  Warning: Action Required
                </h3>
                <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                  Deactivating this location will affect other dependent records. Please review the impact below.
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
                      if (lowerKey.includes("count") || lowerKey.includes("pricing")) return null;
                      
                      let hasContent = false;
                      if (Array.isArray(val)) {
                         hasContent = val.length > 0;
                      } else if (typeof val === 'object' && val !== null) {
                         const objEntries = Object.entries(val).filter(([subKey]) => {
                           const lk = subKey.toLowerCase();
                           return !lk.includes("count") && !lk.includes("pricing");
                         });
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
                                   <li key={i} style={{ marginBottom: "4px" }}>{typeof item === 'object' ? item.name || item.title || item.firstName || item._id : item}</li>
                                 ))}
                               </ul>
                             ) : (
                               <span style={{ color: "#94a3b8", fontStyle: "italic" }}>None</span>
                             )
                           ) : (
                             <ul style={{ margin: 0, paddingLeft: "16px" }}>
                               {Object.entries(val).map(([subKey, subVal]) => {
                                 const lk = subKey.toLowerCase();
                                 if (lk.includes("count") || lk.includes("pricing")) return null;
                                 
                                 if (Array.isArray(subVal)) {
                                   if (subVal.length === 0) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <ul style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}>
                                          {subVal.map((item, i) => (
                                            <li key={i} style={{ marginBottom: "4px" }}>{typeof item === 'object' ? item.name || item.title || item.firstName || item._id : item}</li>
                                          ))}
                                        </ul>
                                     </li>
                                   );
                                 } else {
                                   if (!subVal) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <span style={{marginLeft: "8px"}}>{typeof subVal === 'object' ? subVal.name || subVal.title || subVal.firstName || subVal._id : subVal}</span>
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
                  outline: "none"
                }}
                onMouseOver={(e) => e.target.style.background = "#b91c1c"}
                onMouseOut={(e) => e.target.style.background = "#dc2626"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const rawId = locationToDeactivate?.id || locationToDeactivate?._id;
                  const finalId = typeof rawId === 'object' ? (rawId.$oid || rawId.toString()) : rawId;
                  statusMutation.mutate({
                    id: finalId,
                    payload: { status: false, isActive: false, confirmed: true }
                  });
                }}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending ? <Loader2 size={16} className={usersStyles.spin} /> : "Deactivate"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Location Modal */}
      {isModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3>Add New Location</h3>
              <button
                className={styles.closeBtn}
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <AddLocation
                onClose={() => {
                  setIsModalOpen(false);
                  refetch();
                }}
                isPopup={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationList;
