import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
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
  Briefcase,
  Eye,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Loader2,
  AlertTriangle,
  CheckCircle
} from "lucide-react";
import {
  fetchServices,
  removeService,
  updateService,
  updateServiceStatusAPI
} from "../../services/serviceServices";
import { exportToCSV } from "../../utils/exportUtils";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import ServiceForm from "./ServiceForm";
import SubserviceForm from "./SubserviceForm";
import styles from "./manageService.module.css";
import usersStyles from "../Users/users.module.css";
import locationStyles from "../Location/locationList.module.css";
import { fetchCategories } from "../../services/categoryServices";
import { fetchPackages } from "../../services/packageServices";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const possibleId = obj._id || obj.id;
  if (possibleId && typeof possibleId === "object" && possibleId.$oid) return possibleId.$oid;
  if (typeof possibleId === "string") return possibleId;
  if (obj.data) return findId(obj.data);
  if (obj.result) return findId(obj.result);
  if (obj.$oid) return obj.$oid;
  return null;
};

const MASTER_COLUMN_CONFIGS = {
  name: { header: "SERVICE NAME", key: "name", sortable: true },
  category: { header: "CATEGORY", key: "category", sortable: true },
  locations: { header: "LOCATIONS", key: "locations" },
  tiers: { header: "TIERS", key: "tiers" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManageService = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [view, setView] = useState("list"); // "list" or "detail"
  const [selectedService, setSelectedService] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  
  // Deactivation Diagnosis States
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [serviceToDeactivate, setServiceToDeactivate] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [editingSubservice, setEditingSubservice] = useState(null);

  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({
    category: "",
  });
  const [tempFilters, setTempFilters] = useState({
    category: "",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "category",
    "locations",
    "tiers",
    "isActive",
  ]);

  // --- Fetch Data ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForServiceAdd"],
    queryFn: () => fetchCategories({})
  });
  const categoriesList = useMemo(() => {
    console.log("📡 [ManageService API Debug]: categoriesRes:", categoriesRes);
    if (!categoriesRes) return [];

    // Check all possible response structures
    const raw = categoriesRes.categories || categoriesRes.data || categoriesRes;
    let list = [];

    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      list = raw.data;
    } else if (typeof raw === 'object' && raw !== null) {
      // If it's a single object that might contain the list, try to find it
      const possibleKeys = Object.keys(raw).filter(k => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }

    console.log("✅ [ManageService Parsed Categories]:", list);
    return list;
  }, [categoriesRes]);

  const { data: services, isLoading, isFetching } = useQuery({
    queryKey: ["services", page, activeStatus, appliedFilters],
    queryFn: () => fetchServices({
      page,
      limit: 10,
      isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
      category: appliedFilters.category || undefined
    }),
    placeholderData: (previousData) => previousData,
  });

  // Fetch packages for mapping IDs in impact diagnosis
  const { data: packagesRes } = useQuery({
    queryKey: ["packagesMapping"],
    queryFn: () => fetchPackages({ limit: 1000 }),
  });
  const allPackagesList = useMemo(() => {
    if (!packagesRes) return [];
    const raw = packagesRes.packages || packagesRes.data || packagesRes;
    if (Array.isArray(raw)) return raw;
    if (raw?.data && Array.isArray(raw.data)) return raw.data;
    return [];
  }, [packagesRes]);

  // Helper to resolve impact IDs to Names
  const resolveImpactName = (item, parentKey) => {
    if (typeof item === "object" && item !== null) {
      return item.name || item.title || item.tierName || null;
    }
    const val = String(item);
    
    // Attempt to map from context if it looks like an ID
    if (val.length === 24) {
      if (parentKey.toLowerCase().includes("package")) {
        const p = allPackagesList.find(x => findId(x) === val);
        if (p) return p.name || p.title;
      }
      if (parentKey.toLowerCase().includes("category")) {
        const c = categoriesList.find(x => findId(x) === val);
        if (c) return c.name;
      }
      if (parentKey.toLowerCase().includes("service")) {
        const s = services?.data?.find(x => findId(x) === val);
        if (s) return s.name;
      }
      return null; // Hide raw IDs completely
    }

    // Hide raw numbers (like counts) or raw primitives
    if (!isNaN(val)) return null;
    
    return val;
  };

  // Switch to full API based logic with live search
  const displayServices = useMemo(() => {
    let filtered = Array.isArray(services?.data) ? services.data : [];

    // Local Status Filtering
    if (activeStatus === "Active") {
      filtered = filtered.filter(s => s.isActive !== false);
    } else if (activeStatus === "Inactive") {
      filtered = filtered.filter(s => s.isActive === false);
    }

    if (!searchTerm) return filtered;

    const lowerSearch = searchTerm.toLowerCase();
    return filtered.filter(s => {
      const nameMatch = s.name?.toLowerCase().includes(lowerSearch);
      const categoryMatch = s.category?.toLowerCase().includes(lowerSearch);
      const locationMatch = s.locations?.some(loc => {
        const locName = typeof loc === 'string' ? loc : (loc.name || loc.cityName || "");
        return locName.toLowerCase().includes(lowerSearch);
      });

      return nameMatch || categoryMatch || locationMatch;
    });
  }, [services, searchTerm, activeStatus]);

  // Sync selected service when data updates
  React.useEffect(() => {
    if (view === "detail" && selectedService) {
      const currentId = findId(selectedService);
      const updated = services?.data?.find(s => findId(s) === currentId);
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedService)) {
        setSelectedService(updated);
      }
    }
  }, [services, view, selectedService]);

  const deleteMutation = useMutation({
    mutationFn: removeService,
    onSuccess: () => queryClient.invalidateQueries(["services"]),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateService(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(["services"]);
      setEditingField(null);
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateServiceStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries(["services"]);
      setDiagnosisModalOpen(false);
    },
  });

  const handleToggleStatus = async (row) => {
    if (row.isActive) {
      // Deactivating -> Needs diagnosis first
      try {
        setIsCheckingDiagnosis(true);
        // Step 1: Send exact payload user requested for diagnosis
        const res = await updateServiceStatusAPI(findId(row), { isActive: false, confirmed: false }, true);
        setDiagnosisData(res.data || res);
        setServiceToDeactivate(row);
        setDiagnosisModalOpen(true);
      } catch (err) {
        // Error handled in API utility
      } finally {
        setIsCheckingDiagnosis(false);
      }
    } else {
      // Activating -> direct confirmation
      if (window.confirm("Are you sure you want to activate this service?")) {
        // Assume activation payload if they decide to activate
        statusMutation.mutate({ id: findId(row), payload: { isActive: true, confirmed: true } });
      }
    }
  };

  // Inline Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const handleEditClick = (field, value) => {
    setEditingField(field);
    setEditValue(value);
  };

  const handleSaveInline = (field) => {
    const id = findId(selectedService);
    updateMutation.mutate({
      id,
      data: { [field]: editValue },
    });
  };

  const handleDelete = (row) => {
    const id = findId(row);
    if (window.confirm("Are you sure you want to deactivate this service?")) {
      deleteMutation.mutate(id);
    }
  };

  // --- Table Rendering Helpers ---
  const renderCell = (row, key) => {
    const value = row[key];

    switch (key) {
      case "name":
        return (
          <span
            className={usersStyles.clickableName}
            onClick={() => {
              const loc = row.locations?.[0];
              const locName = typeof loc === 'string' ? loc : (loc?.name || loc?.cityName || "");
              navigate(`/services/${findId(row)}`, { state: { initialLocation: locName } });
            }}
          >
            {value}
          </span>
        );
      case "category": {
        // Resolve categoryId to category name
        const catId = row.categoryId || value;
        const cat = categoriesList.find(
          (c) => (c._id || c.id) === catId
        );
        const catName = cat?.name || cat?.label || cat?.value || catId || "—";
        return (
          <span style={{ fontSize: "14px", color: "#1B2559" }}>
            {catName}
          </span>
        );
      }
      case "locations": {
        const locationNames = Array.isArray(row.locations)
          ? row.locations.map(loc => typeof loc === 'string' ? loc : (loc.name || loc.cityName || "Unknown"))
          : [];
        return (
          <span style={{ fontSize: "14px", color: "#1B2559" }}>
            {locationNames.join(", ") || "No locations"}
          </span>
        );
      }
      case "tiers": {
        const tierNames = Array.isArray(row.tiers)
          ? row.tiers.map(t => typeof t === 'string' ? t : (t.name || t.tierName || "Tier"))
          : [];
        return (
          <span style={{ fontSize: "13px", color: "#1B2559" }}>
            {tierNames.length > 0
              ? tierNames.map((name, i) => (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      background: "#f0f4ff",
                      color: "#1089cb",
                      borderRadius: "12px",
                      padding: "2px 10px",
                      fontSize: "12px",
                      fontWeight: 500,
                      marginRight: "4px",
                      marginBottom: "2px",
                    }}
                  >
                    {name}
                  </span>
                ))
              : <span style={{ color: "#a3aed0" }}>No tiers</span>
            }
          </span>
        );
      }
      case "isActive":
        return (
          <span className={value ? usersStyles.statusActive : usersStyles.statusInactive}>
            {value ? "Active" : "Inactive"}
          </span>
        );
      default:
        return value || "N/A";
    }
  };

  const columns = visibleKeys.map((key) => ({
    ...MASTER_COLUMN_CONFIGS[key],
    render: (row) => renderCell(row, key),
  }));

  // Actions column
  columns.push({
    header: "ACTIONS",
    key: "actions",
    render: (row) => (
      <div className={usersStyles.actionGroup} style={{ gap: '12px' }}>
        <button
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          onClick={() => {
            const loc = row.locations?.[0];
            const locName = typeof loc === 'string' ? loc : (loc?.name || loc?.cityName || "");
            navigate(`/services/${findId(row)}`, { state: { initialLocation: locName } });
          }}
          title="Edit Details"
        >
          <Pencil size={16} color="#1089cb" />
        </button>
        <button
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
          onClick={() => handleToggleStatus(row)}
          title={row.isActive ? "Deactivate" : "Activate"}
          disabled={isCheckingDiagnosis}
        >
          {isCheckingDiagnosis && serviceToDeactivate && findId(serviceToDeactivate) === findId(row) ? (
            <Loader2 size={16} className="gx-spin" color="#ee5d50" />
          ) : row.isActive ? (
            <Trash2 size={16} color="#ee5d50" />
          ) : (
            <UserCheck size={16} color="#1089CB" />
          )}
        </button>
      </div>
    ),
  });

  // --- Render Detail (Removed for Navigation) ---
  /* if (view === "detail" && selectedService) {
    ...
  } */

  return (
    <div className={usersStyles.pageContainer}>
      {isLoading && (
        <Loader fullPage={true} text="Loading Services..." />
      )}

      <div className={usersStyles.header}>
        <h1 className={usersStyles.title}>Services</h1>

        <div className={usersStyles.actions}>
          <div className={usersStyles.searchWrapper}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={usersStyles.searchInput}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* --- FILTER --- */}
          <div className={usersStyles.columnManagerContainer}>
            <button className={usersStyles.secondaryBtn} onClick={() => {
              setTempFilters(appliedFilters);
              setShowFilters(!showFilters);
            }}>
              <Filter size={14} /> Filter
              {appliedFilters.category && <div className={usersStyles.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'transparent' }}
                  onClick={() => setShowFilters(false)}
                />
                <div className={usersStyles.filterPopup}>
                  <div className={usersStyles.popupHeader}>
                    <span>Filter Services</span>
                    <X size={14} className={usersStyles.cursorPointer} onClick={() => setShowFilters(false)} />
                  </div>
                  <div className={usersStyles.popupBody}>
                    <div className={usersStyles.inputBox}>
                      <label>Category</label>
                      <select
                        style={{ width: '100%', height: '40px', padding: '8px', border: '1px solid #d1d9e6', borderRadius: '8px', fontSize: '13px', color: '#1B2559', background: '#fff' }}
                        value={tempFilters.category}
                        onChange={(e) => setTempFilters({ ...tempFilters, category: e.target.value })}
                      >
                        <option value="">All Categories</option>
                        {categoriesList.map(cat => (
                          <option key={cat._id} value={cat.label || cat.name || cat.value}>{cat.label || cat.name || cat.value}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className={usersStyles.popupFooter}>
                    <button className={usersStyles.resetBtn} onClick={() => {
                      const reset = { category: "" };
                      setTempFilters(reset);
                      setAppliedFilters(reset);
                      setShowFilters(false);
                    }}>Reset</button>
                    <button className={usersStyles.applyBtn} onClick={() => {
                      setAppliedFilters(tempFilters);
                      setShowFilters(false);
                    }}>Apply</button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={usersStyles.secondaryBtn} onClick={() => exportToCSV(displayServices, "services_export", visibleKeys)}>
            <Download size={14} /> Export
          </button>

          {/* --- SETTINGS (Column Manager) --- */}
          <div className={usersStyles.columnManagerContainer}>
            <button className={usersStyles.secondaryBtn} onClick={() => setShowColManager(!showColManager)}>
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'transparent' }}
                  onClick={() => setShowColManager(false)}
                />
                <div className={usersStyles.colDropdown}>
                  <div className={usersStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X size={14} className={usersStyles.cursorPointer} onClick={() => setShowColManager(false)} />
                  </div>
                  <div className={usersStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={usersStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() => {
                            setVisibleKeys(prev => {
                              const isVisible = prev.includes(key);
                              const newSet = isVisible ? prev.filter(k => k !== key) : [...prev, key];
                              // Maintain original order
                              return Object.keys(MASTER_COLUMN_CONFIGS).filter(k => newSet.includes(k));
                            });
                          }}
                        />
                        {MASTER_COLUMN_CONFIGS[key].header}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={usersStyles.secondaryBtn} onClick={() => navigate("/services/add")}>
            <Plus size={14} /> Add Service
          </button>
        </div>
      </div>

      <div className={usersStyles.card}>
        <div className={usersStyles.tabs}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab}
              onClick={() => {
                setActiveStatus(s);
                setPage(1);
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className={usersStyles.responsiveTable}>
          <Table columns={columns} data={displayServices} />
        </div>

        {/* Global Pagination Footer - Fixed Design */}
        {(services?.pagination?.totalResults > 10 || services?.totalResults > 10 || (services?.data?.length === 10)) && (
          <div className={locationStyles.paginationStickyBar}>
            <div className={locationStyles.paginationInfo}>
              Showing <b>{displayServices.length}</b> services
            </div>
            <div className={locationStyles.paginationControls}>
              <button
                className={locationStyles.pageBtn}
                disabled={page === 1}
                onClick={() => {
                  setPage((p) => p - 1);
                  window.scrollTo(0, 0);
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <span className={locationStyles.pageNumber}>
                Page <b>{page}</b> of{" "}
                <b>{services?.pagination?.pages || 1}</b>
              </span>
              <button
                className={locationStyles.pageBtn}
                disabled={page >= (services?.pagination?.pages || 1)}
                onClick={() => {
                  setPage((p) => p + 1);
                  window.scrollTo(0, 0);
                }}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Deactivate Diagnosis Modal */}
      {diagnosisModalOpen && serviceToDeactivate && (
        <Modal
          isOpen={true}
          onClose={() => setDiagnosisModalOpen(false)}
          title="Deactivate Service Confirmation"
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
                  Deactivating this service will affect other dependent records. Please review the impact below.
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
                      // Pre-check to hide empty keys or keys with only nulls
                      const lowerKey = key.toLowerCase();
                      if (lowerKey.includes("count") || lowerKey.includes("pricing")) return null;
                      
                      let hasContent = false;
                      if (Array.isArray(val)) {
                         hasContent = val.map(item => resolveImpactName(item, key)).filter(Boolean).length > 0;
                      } else if (typeof val === 'object' && val !== null) {
                         const objEntries = Object.entries(val).filter(([subKey]) => {
                           const lk = subKey.toLowerCase();
                           return !lk.includes("count") && !lk.includes("pricing");
                         });
                         hasContent = objEntries.some(([subKey, subVal]) => {
                           if (Array.isArray(subVal)) return subVal.map(item => resolveImpactName(item, subKey)).filter(Boolean).length > 0;
                           return !!resolveImpactName(subVal, subKey);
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
                             val.map(item => resolveImpactName(item, key)).filter(Boolean).length > 0 ? (
                               <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                 {val.map(item => resolveImpactName(item, key)).filter(Boolean).map((resolved, i) => (
                                   <li key={i} style={{ marginBottom: "4px" }}>{resolved}</li>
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
                                   const resolvedArr = subVal.map(item => resolveImpactName(item, subKey)).filter(Boolean);
                                   if (resolvedArr.length === 0) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <ul style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}>
                                          {resolvedArr.map((resolved, i) => (
                                            <li key={i} style={{ marginBottom: "4px" }}>{resolved}</li>
                                          ))}
                                        </ul>
                                     </li>
                                   );
                                 } else {
                                   const resolved = resolveImpactName(subVal, subKey);
                                   if (!resolved) return null;
                                   return (
                                     <li key={subKey} style={{ marginBottom: "8px" }}>
                                        <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong>
                                        <span style={{marginLeft: "8px"}}>{resolved}</span>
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
                  <Loader2 className="gx-spin" size={24} style={{ margin: "0 auto 10px" }} />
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
                  transition: "background 0.2s"
                }}
                onMouseOver={(e) => e.target.style.background = "#b91c1c"}
                onMouseOut={(e) => e.target.style.background = "#dc2626"}
                onClick={() => {
                  statusMutation.mutate({
                    id: findId(serviceToDeactivate),
                    payload: { isActive: false, confirmed: true }
                  });
                }}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending ? <Loader2 size={16} className="gx-spin" /> : "Deactivate"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={selectedService ? "Edit Service" : "Add New Service"}
        >
          <ServiceForm
            initialData={selectedService}
            onClose={() => setIsModalOpen(false)}
          />
        </Modal>
      )}
    </div>
  );
};

export default ManageService;
