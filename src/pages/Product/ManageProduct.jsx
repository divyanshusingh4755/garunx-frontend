import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Loader2,
  Filter,
  Download,
  X,
  Check,
  ArrowLeft,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Upload,
  UserCheck,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { fetchComponents, removeComponent, updateComponent, toggleComponentStatus, updateProductStatusAPI } from "../../services/productServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchServices } from "../../services/serviceServices";
import { uploadLocationImage } from "../../services/locationServices";
import { exportToCSV } from "../../utils/exportUtils";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import ComponentForm from "./ProductForm"; // This is actually ComponentForm now
import styles from "./manageProduct.module.css";
import locationStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  return obj._id || obj.id || obj.$oid || String(obj);
};

const resolveImpactName = (item, key, servicesMap = {}) => {
  if (!item) return null;
  
  if (typeof item === 'string') {
     if (/^[0-9a-fA-F]{24}$/.test(item)) {
       return servicesMap[item] || null;
     }
     return item;
  }
  
  let resolvedName = item.name || item.title || item.tierName || item.locationName || item.packageName || item.serviceName;
  if (!resolvedName && item.serviceId) {
    resolvedName = servicesMap[item.serviceId];
  }
  return resolvedName || null;
};

const MASTER_COLUMN_CONFIGS = {
  image: {
    header: "IMG",
    key: "image",
    render: (row) => {
      const img = row.imageUrl || row.image;
      return img ? (
        <img src={img} alt="" className={styles.productCircleImg} />
      ) : (
        <div className={styles.productFallbackIcon}>
          <Layers size={18} />
        </div>
      );
    },
  },
  name: { header: "COMPONENT NAME", key: "name", sortable: true },
  categoryName: { header: "CATEGORY", key: "categoryName", sortable: true },
  isRemovable: { header: "REMOVABLE", key: "isRemovable" },
  isBundled: { header: "BUNDLED", key: "isBundled" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManageComponent = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [page, setPage] = useState(1);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [componentToDeactivate, setComponentToDeactivate] = useState(null);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    category: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    category: "",
  });

  // Debounce Search Logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setAppliedFilters((prev) => ({
        ...prev,
        searchTerm: quickSearch,
      }));
      setPage(1);
    }, 800);

    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    if (quickSearch !== tempFilters.searchTerm) {
      setQuickSearch(tempFilters.searchTerm);
    }
    setPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { searchTerm: "", category: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setPage(1);
    setShowFilters(false);
  };

  // Edit States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "name",
    "categoryName",
    "isRemovable",
    "isBundled",
    "isActive",
  ]);

  // --- 1. Fetch Data ---
  const {
    data: apiResponse,
    isLoading,
    isFetching,
    refetch
  } = useQuery({
    queryKey: [
      "components",
      appliedFilters.category,
      appliedFilters.searchTerm,
      activeStatus,
      page,
    ],
    queryFn: () =>
      fetchComponents({
        categoryName: appliedFilters.category || undefined,
        searchTerm: appliedFilters.searchTerm || undefined,
        isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
        page,
      }),
    placeholderData: (previousData) => previousData,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  // --- 1.1 Fetch Categories for Mapping ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForMapping"],
    queryFn: () => fetchCategories({ type: "product" }),
  });

  const categoriesMap = useMemo(() => {
    const list = Array.isArray(categoriesRes) ? categoriesRes : (categoriesRes?.data || categoriesRes?.categories || []);
    const map = {};
    list.forEach(cat => {
      map[cat._id] = cat.label || cat.name;
    });
    return map;
  }, [categoriesRes]);

  const { data: servicesRes } = useQuery({
    queryKey: ["allServicesForMapping"],
    queryFn: () => fetchServices({}),
  });

  const servicesMap = useMemo(() => {
    const list = Array.isArray(servicesRes) ? servicesRes : (servicesRes?.services || servicesRes?.data || []);
    const map = {};
    list.forEach(svc => {
      map[svc._id || svc.id] = svc.name || svc.title || svc.serviceName;
    });
    return map;
  }, [servicesRes]);

  const components = useMemo(() => {
    let list = [];
    if (Array.isArray(apiResponse)) {
      list = apiResponse;
    } else if (Array.isArray(apiResponse?.data)) {
      list = apiResponse.data;
    }

    if (activeStatus === "Active") {
      list = list.filter((p) => p.isActive !== false);
    } else if (activeStatus === "Inactive") {
      list = list.filter((p) => p.isActive === false);
    }

    return list.map(item => ({
      ...item,
      categoryName: categoriesMap[item.categoryId] || item.categoryId || "---"
    }));
  }, [apiResponse, activeStatus, categoriesMap]);

  const totalPagesCount = apiResponse?.totalPages || 1;
  const showPagination = totalPagesCount > 1;

  // --- 2. Mutations ---
  const updateMutation = useMutation({
    mutationFn: (payload) => {
      const componentId = selectedComponent?._id?.$oid || selectedComponent?._id;
      return updateComponent(componentId, payload);
    },
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["components"]);
      const newDoc = updatedData?.data || updatedData;
      setSelectedComponent(newDoc);
      setEditingField(null);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateProductStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries(["components"]);
      setDiagnosisModalOpen(false);
    },
  });

  const handleToggleStatus = async (row) => {
    if (row.isActive !== false) {
      // Deactivating -> Needs diagnosis first
      try {
        setIsCheckingDiagnosis(true);
        const res = await updateProductStatusAPI(findId(row), { isActive: false, confirmed: false }, true);
        setDiagnosisData(res.data || res);
        setComponentToDeactivate(row);
        setDiagnosisModalOpen(true);
      } catch (err) {
      } finally {
        setIsCheckingDiagnosis(false);
      }
    } else {
      // Activating -> direct confirmation
      if (window.confirm("Are you sure you want to activate this component?")) {
        statusMutation.mutate({ id: findId(row), payload: { isActive: true, confirmed: true } });
      }
    }
  };

  // --- 3. Handlers ---
  const handleExport = () => {
    if (!components.length) return toast.error("No data to export");
    exportToCSV(components, "Components_Report", visibleKeys);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineSave = (key) => {
    if (!selectedComponent) return;
    const payload = {
      [key]: (key === "isRemovable" || key === "isBundled")
        ? editValue === "true" || editValue === true
        : editValue,
    };
    updateMutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        updateMutation.mutate({ imageUrl: url });
      }
    } catch (err) {
      console.error("Image upload failed:", err);
    }
  };

  // --- 4. Columns Definition ---
  const dynamicColumns = useMemo(() => {
    const cols = [];
    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return;
      const config = { ...MASTER_COLUMN_CONFIGS[key] };

      if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => {
              setSelectedComponent(row);
              setView("detail");
            }}
          >
            {row.name}
          </span>
        );
      } else if (key === "isRemovable" || key === "isBundled") {
        config.render = (row) => (
          <span className={row[key] ? styles.statusYes : styles.statusNo}>
            {row[key] ? "Yes" : "No"}
          </span>
        );
      } else if (key === "isActive") {
        config.render = (row) => (
          <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
            {row.isActive !== false ? "Active" : "Inactive"}
          </span>
        );
      }
      cols.push(config);
    });

    cols.push({
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={usersStyles.actionGroup}>
          <button
            className={usersStyles.deleteBtn}
            onClick={() => {
              setSelectedComponent(row);
              setView("detail");
            }}
          >
            <Pencil size={20} color="#4f46e5" />
          </button>
          <button
            className={usersStyles.deleteBtn}
            onClick={() => handleToggleStatus(row)}
            disabled={isCheckingDiagnosis && componentToDeactivate?._id === row._id}
          >
            {isCheckingDiagnosis && componentToDeactivate?._id === row._id ? (
              <Loader2 size={20} className="gx-spin" />
            ) : row.isActive !== false ? (
              <Trash2 size={20} color="#ee5d50" />
            ) : (
              <UserCheck size={20} color="#1089CB" />
            )}
          </button>
        </div>
      ),
    });
    return cols;
  }, [visibleKeys, statusMutation]);

  // --- 5. Detail View Render ---
  if (view === "detail" && selectedComponent) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button
              onClick={() => setView("list")}
              className={locationStyles.closeBtn}
              style={{ display: "flex", alignItems: "center", gap: "5px", padding: "8px 15px", borderRadius: "10px" }}
            >
              <ArrowLeft size={18} /> Back
            </button>
            <h2 className={locationStyles.tableTitle}>Component Detail</h2>
          </div>

          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Overview</span>
          </div>

          <div className={locationStyles.detailsContentWrapper}>
            <div className={locationStyles.detailsGridContainer}>
              {[
                { label: "Component Name", key: "name", value: selectedComponent?.name },
                { label: "Category", key: "categoryName", value: selectedComponent?.categoryName },
                { label: "Removable", key: "isRemovable", value: selectedComponent?.isRemovable ? "Yes" : "No" },
                { label: "Bundled", key: "isBundled", value: selectedComponent?.isBundled ? "Yes" : "No" },
                { label: "Description", key: "description", value: selectedComponent?.description, type: 'html' },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          {field.type === 'html' ? (
                            <div style={{ flex: 1, minWidth: '300px' }}>
                              <RichTextEditor
                                value={editValue}
                                onChange={(html) => setEditValue(html)}
                              />
                            </div>
                          ) : (field.key === "isRemovable" || field.key === "isBundled") ? (
                            <select
                              className={locationStyles.inlineSelect}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                            >
                              <option value="true">Yes</option>
                              <option value="false">No</option>
                            </select>
                          ) : (
                            <input
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            />
                          )}
                          <Check size={16} className={locationStyles.saveIcon} onClick={() => handleInlineSave(field.key)} />
                          <X size={16} className={locationStyles.cancelIcon} onClick={() => setEditingField(null)} />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          {field.type === 'html' ? (
                            <div
                              className={locationStyles.fieldValue}
                              dangerouslySetInnerHTML={{ __html: field.value || "---" }}
                            />
                          ) : (
                            <span className={locationStyles.fieldValue}>{field.value || "---"}</span>
                          )}
                          <Pencil size={14} className={locationStyles.editIconSmall} onClick={() => {
                            setEditingField(field.key);
                            setEditValue(field.type === 'html' ? (field.value || "") : String(selectedComponent[field.key] || ""));
                          }} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className={locationStyles.imageSectionBottom} style={{ padding: "0 25px" }}>
              <label className={locationStyles.fieldLabel}>Component Image</label>
              <div className={styles.detailImageContainer} onClick={() => document.getElementById("compDetailImageInput").click()}>
                {selectedComponent?.imageUrl ? (
                  <div className={styles.detailImageWrapper}>
                    <img src={selectedComponent.imageUrl} alt="Component" className={styles.detailPreviewImg} />
                    <div className={styles.imageEditOverlay}><Upload size={20} /><span>Change Image</span></div>
                  </div>
                ) : (
                  <div className={styles.detailImageFallback}><Layers size={48} color="#a3aed0" /><span>Upload Image</span></div>
                )}
                <input id="compDetailImageInput" type="file" hidden accept="image/*" onChange={handleImageUpdate} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={usersStyles.pageContainer}>
      {(isLoading || (isFetching && components.length === 0)) && (
        <Loader fullPage={true} text="Loading Components..." />
      )}

      <div className={locationStyles.tableCard}>
        <div className={locationStyles.tableHeaderSection}>
          <h2 className={locationStyles.tableTitle}>Components</h2>

          <div className={locationStyles.rightActions}>
            <div className={locationStyles.searchContainer}>
              <input
                type="text"
                placeholder="Quick Search..."
                className={locationStyles.searchInput}
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
              />
            </div>

            <div className={locationStyles.relative}>
              <button className={locationStyles.ghostBtn} onClick={() => setShowFilters(!showFilters)}>
                <Filter size={16} /> Filter
              </button>
              {showFilters && (
                <>
                  <div className={locationStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                  <div className={locationStyles.filterPopup}>
                    <div className={locationStyles.popupHeader}>
                      <span>Advanced Filters</span>
                      <X size={14} onClick={() => setShowFilters(false)} className={locationStyles.cursorPointer} />
                    </div>
                    <div className={locationStyles.popupBody}>
                      <div className={locationStyles.inputBox}>
                        <label>Category</label>
                        <input
                          placeholder="Filter by category"
                          value={tempFilters.category}
                          onChange={(e) => setTempFilters({ ...tempFilters, category: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className={locationStyles.popupFooter}>
                      <button className={locationStyles.resetBtn} onClick={handleResetFilters}>Reset</button>
                      <button className={locationStyles.applyBtn} onClick={handleApplyFilters}>Apply</button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button className={locationStyles.ghostBtn} onClick={handleExport}><Download size={12} /> Export</button>

            <div className={locationStyles.columnManagerWrapper}>
              <button className={locationStyles.ghostBtn} onClick={() => setShowColManager(!showColManager)}>
                <Settings2 size={12} /> Settings
              </button>
              {showColManager && (
                <>
                  <div className={locationStyles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                  <div className={locationStyles.colDropdown}>
                    <div className={locationStyles.dropdownHeader}><span>Manage Columns</span><X size={12} onClick={() => setShowColManager(false)} /></div>
                    <div className={locationStyles.optionsList}>
                      {Object.keys(MASTER_COLUMN_CONFIGS).map(key => (
                        <label key={key} className={locationStyles.colOption}>
                          <input type="checkbox" checked={visibleKeys.includes(key)} onChange={() => toggleColumn(key)} />
                          {MASTER_COLUMN_CONFIGS[key].header}
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button className={locationStyles.primaryBtn} onClick={() => { setSelectedComponent(null); setIsModalOpen(true); }}>
              <Plus size={12} /> Add Component
            </button>
          </div>
        </div>

        <div className={usersStyles.tabs}>
          {["All", "Active", "Inactive"].map(s => (
            <button key={s} className={activeStatus === s ? usersStyles.tabActive : usersStyles.tab} onClick={() => setActiveStatus(s)}>{s}</button>
          ))}
        </div>

        <div className={locationStyles.globalTableContainer}>
          <Table columns={dynamicColumns} data={components} />
        </div>

        {showPagination && (
          <div className={locationStyles.paginationStickyBar}>
            <div className={locationStyles.paginationInfo}>Showing <b>{apiResponse?.totalCount || components.length}</b> components</div>
            <div className={locationStyles.paginationControls}>
              <button className={locationStyles.pageBtn} disabled={page === 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={18} /></button>
              <span className={locationStyles.pageNumber}>Page <b>{page}</b> of <b>{totalPagesCount}</b></span>
              <button className={locationStyles.pageBtn} disabled={page === totalPagesCount} onClick={() => setPage(p => p + 1)}><ChevronRight size={18} /></button>
            </div>
          </div>
        )}
      </div>

      {diagnosisModalOpen && componentToDeactivate && (
        <Modal
          isOpen={true}
          onClose={() => setDiagnosisModalOpen(false)}
          title="Deactivate Component Confirmation"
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
                  Deactivating this component will affect other dependent records. Please review the impact below.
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
                         hasContent = val.map(item => resolveImpactName(item, key, servicesMap)).filter(Boolean).length > 0;
                      } else if (typeof val === 'object' && val !== null) {
                         const objEntries = Object.entries(val).filter(([subKey]) => {
                           const lk = subKey.toLowerCase();
                           return !lk.includes("count") && !lk.includes("pricing");
                         });
                         hasContent = objEntries.some(([subKey, subVal]) => {
                           if (Array.isArray(subVal)) return subVal.map(item => resolveImpactName(item, subKey, servicesMap)).filter(Boolean).length > 0;
                           return !!resolveImpactName(subVal, subKey, servicesMap);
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
                             val.map(item => resolveImpactName(item, key, servicesMap)).filter(Boolean).length > 0 ? (
                               <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                 {[...new Set(val.map(item => resolveImpactName(item, key, servicesMap)).filter(Boolean))].map((resolved, i) => (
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
                                   const resolvedArr = [...new Set(subVal.map(item => resolveImpactName(item, subKey, servicesMap)).filter(Boolean))];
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
                                   const resolved = resolveImpactName(subVal, subKey, servicesMap);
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
                  transition: "background 0.2s",
                  border: "none",
                  outline: "none"
                }}
                onMouseOver={(e) => e.target.style.background = "#b91c1c"}
                onMouseOut={(e) => e.target.style.background = "#dc2626"}
                onClick={() => {
                  statusMutation.mutate({
                    id: findId(componentToDeactivate),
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
        <Modal isOpen={isModalOpen} title={selectedComponent ? "Edit Component" : "Add New Component"} onClose={() => setIsModalOpen(false)}>
          <ComponentForm
            editData={selectedComponent}
            onClose={() => setIsModalOpen(false)}
            onSuccess={() => { setIsModalOpen(false); refetch(); }}
          />
        </Modal>
      )}
    </div>
  );
};

export default ManageComponent;
