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
  Tag,
  Layers,
  LayoutGrid,
  Upload,
  UserCheck,
  AlertTriangle
} from "lucide-react";
import {
  fetchCategories,
  removeCategory,
  updateCategory,
  toggleCategoryStatus,
  updateCategoryStatusAPI
} from "../../services/categoryServices";
import { uploadLocationImage } from "../../services/locationServices";
import { exportDataAPI, extractExportId } from "../../utils/exportUtils";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import CategoryForm from "./CategoryForm";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./manageCategory.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import usersStyles from "../Users/users.module.css"; // Reuse some layout styles
import locationStyles from "../Location/locationList.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  image: {
    header: "IMG",
    key: "image",
    render: (row) => (
      row.image ? (
        <img src={row.image} alt="" className={styles.categoryCircleImg} />
      ) : (
        <div className={styles.categoryFallbackIcon}><Tag size={18} /></div>
      )
    )
  },
  label: { header: "LABEL", key: "label", sortable: true },
  value: { header: "VALUE", key: "value", sortable: true },
  type: { header: "TYPE", key: "type", sortable: true },
  // displayOrder: { header: "ORDER", key: "displayOrder", sortable: true },
  description: { header: "DESCRIPTION", key: "description" },
  status: { header: "STATUS", key: "status" },
};

const ManageCategory = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [categoryToDeactivate, setCategoryToDeactivate] = useState(null);

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    type: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    type: "",
  });

  // Edit States for Inline Editing
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState([
    "image",
    "label",
    "value",
    "type",
    "status",
  ]);

  // Debounce Search Logic
  

  const handleApplyFilters = () => {
    setAppliedFilters(tempFilters);
    if (quickSearch !== tempFilters.searchTerm) {
      setQuickSearch(tempFilters.searchTerm);
    }
    setPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    const reset = { searchTerm: "", type: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setQuickSearch("");
    setPage(1);
    setShowFilters(false);
  };

  const {
    data: apiResponse,
    isLoading,
    isFetching,
    error
  } = useQuery({
    queryKey: [
      "categories",
      appliedFilters.type,
      appliedFilters.searchTerm,
      activeStatus,
      page,
      limit
    ],
    queryFn: () =>
      fetchCategories({
        searchTerm: appliedFilters.searchTerm || undefined,
        type: appliedFilters.type || undefined,
        isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
        page,
        limit,
      }),
    placeholderData: (previousData) => previousData,
  });

  // Handle various API return structures
  const categories = useMemo(() => {
    // Filter locally if backend doesn't filter
    const list = Array.isArray(apiResponse) ? apiResponse : (apiResponse?.categories || apiResponse?.data || []);
    if (activeStatus === "Active") {
      return list.filter(c => c.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter(c => c.isActive === false);
    }
    return list;
  }, [apiResponse, activeStatus]);

  const pagination = useMemo(() => {
    return apiResponse?.pagination || { total: categories.length, page: 1, limit: 10 };
  }, [apiResponse, categories]);

  const totalPages = Math.ceil((pagination.total || categories.length) / limit);

  // Mutations
  const deleteMutation = useMutation({
    mutationFn: removeCategory,
    onSuccess: () => {
      queryClient.invalidateQueries(["categories"]);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateCategoryStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries(["categories"]);
    },
    onError: (err) => {
      console.error("Status update failed:", err);
    }
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateCategory(selectedCategory?._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["categories"]);
      const newDoc = updatedData?.data || updatedData;
      setSelectedCategory(newDoc);
      setEditingField(null);
    },
  });

  const handleInlineSave = (key) => {
    if (!selectedCategory) return;
    const { _id, createdAt: _c, updatedAt: _u, __v: _v, ...rest } = selectedCategory;
    const payload = {
      ...rest,
      [key]: editValue,
    };

    // Auto-update value if label is changed
    if (key === "label") {
      payload.value = editValue
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
    }

    updateMutation.mutate(payload);
  };
  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url && selectedCategory) {
        const { _id, createdAt, updatedAt, __v, ...rest } = selectedCategory;
        updateMutation.mutate({ ...rest, image: url });
      }
    } catch (err) {
      console.error("Image update failed:", err);
    }
  };

  const handleExport = () => {
    if (!categories.length) return toast.error("No data to export");
    exportDataAPI("/category/export", { categoryIds: categories.map(extractExportId).filter(Boolean) }, "Categories_Report");
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS).filter(key => visibleKeys.includes(key)).forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "image") {
        config.render = (row) => (
          row.image ? (
            <img src={row.image} alt="" className={commonStyles.categoryCircleImg} />
          ) : (
            <div className={commonStyles.categoryFallbackIcon}><Tag size={18} /></div>
          )
        );
      } else if (key === "label") {
        config.render = (row) => (
          <span
            className={usersStyles.clickableName}
            onClick={() => {
              setSelectedCategory(row);
              setView("detail");
            }}
          >
            {row.label}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <div className={styles.nameCell}>
            <span className={commonStyles.cellText}>{row.name}</span>
          </div>
        );
      } else if (key === "type") {
        config.render = (row) => (
          <span className={commonStyles.cellText} style={{ textTransform: 'capitalize' }}>
            {row.type}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => (
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      } else {
        config.render = (row) => (
          <span className={commonStyles.cellText}>
            {row[key]}
          </span>
        );
      }
      cols.push(config);
    });

    cols.push({
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => {
              setSelectedCategory(row);
              setView("detail");
            }}
          >
            <Pencil size={16} />
          </button>
          <button
            className={commonStyles.deleteBtn}
            onClick={async () => {
              if (row.isActive) {
                // Deactivating -> Needs diagnosis
                setCategoryToDeactivate(row);
                setIsCheckingDiagnosis(true);
                try {
                  const res = await updateCategoryStatusAPI(row._id, { isActive: false, confirmed: false }, true);
                  setDiagnosisData(res.data || res);
                  setDiagnosisModalOpen(true);
                } catch (err) {
                  console.error("Diagnosis failed", err);
                } finally {
                  setIsCheckingDiagnosis(false);
                }
              } else {
                // Activating -> Direct confirm
                if (window.confirm("Are you sure you want to activate this category?")) {
                  statusMutation.mutate({ id: row._id, payload: { isActive: true } });
                }
              }
            }}
          >
            {statusMutation.isPending && statusMutation.variables?.id === row._id ? (
              <Loader2 size={16} className={commonStyles.spin} />
            ) : row.isActive ? (
              <Trash2 size={16} />
            ) : (
              <UserCheck size={16} color="#1089CB" />
            )}
          </button>
        </div>
      ),
    });
    return cols;
  }, [visibleKeys, deleteMutation, setView, setSelectedCategory]);

  // --- 5. Detail View Render ---
  if (view === "detail" && selectedCategory) {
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
              onClick={() => setView("list")}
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
            <h2 className={locationStyles.tableTitle}>Category Detail</h2>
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
                { label: "Label", key: "label", value: selectedCategory?.label, canEdit: true },
                {
                  label: "Value",
                  key: "value",
                  value:
                    editingField === "label"
                      ? editValue
                          .toLowerCase()
                          .replace(/\s+/g, "-")
                          .replace(/[^a-z0-9-]/g, "")
                      : selectedCategory?.value,
                  canEdit: false,
                },
                { label: "Type", key: "type", value: selectedCategory?.type, canEdit: true },
                {
                  label: "Description",
                  key: "description",
                  value: selectedCategory?.description,
                  canEdit: true,
                },
              ].map((field) => (
                <div 
                  key={field.key} 
                  className={locationStyles.detailRow}
                  style={field.key === "description" ? { gridColumn: "1 / -1", alignItems: "flex-start" } : {}}
                >
                  <div className={locationStyles.inlineRowWrapper} style={field.key === "description" ? { flexDirection: "column", alignItems: "flex-start", width: "100%" } : {}}>
                    <label className={locationStyles.fieldLabel} style={field.key === "description" ? { marginBottom: "12px" } : {}}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper} style={field.key === "description" ? { width: "100%" } : {}}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup} style={field.key === "description" ? { alignItems: "flex-start" } : {}}>
                          {field.key === "type" ? (
                            <select
                              className={locationStyles.inlineSelect}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                            >
                              <option value="service">Service</option>
                              <option value="product">Product</option>
                            </select>
                          ) : field.key === "description" ? (
                            <div style={{ flex: 1, marginRight: '10px', background: '#fff' }}>
                              <RichTextEditor
                                value={editValue}
                                onChange={(val) => setEditValue(val)}
                              />
                            </div>
                          ) : (
                            <input
                              className={locationStyles.inlineInput}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            />
                          )}
                          <Check
                            size={16}
                            className={locationStyles.saveIcon}
                            onClick={() => handleInlineSave(field.key)}
                            style={field.key === "description" ? { marginTop: "10px" } : {}}
                          />
                          <X
                            size={16}
                            className={locationStyles.cancelIcon}
                            onClick={() => setEditingField(null)}
                            style={field.key === "description" ? { marginTop: "10px" } : {}}
                          />
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon} style={field.key === "description" ? { alignItems: "flex-start" } : {}}>
                          {field.key === "description" ? (
                            <div 
                              className={locationStyles.fieldValue} 
                              dangerouslySetInnerHTML={{ __html: field.value || "---" }} 
                              style={{ flex: 1 }}
                            />
                          ) : (
                            <span className={locationStyles.fieldValue}>
                              {field.value || "---"}
                            </span>
                          )}
                          {field.canEdit !== false && (
                            <Pencil
                              size={14}
                              className={locationStyles.editIconSmall}
                              onClick={() => {
                                setEditingField(field.key);
                                setEditValue(selectedCategory[field.key]);
                              }}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className={locationStyles.detailRow} style={{ gridColumn: "1 / span 2", borderBottom: 'none' }}>
                <div className={locationStyles.inlineRowWrapper} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                  <label className={locationStyles.fieldLabel} style={{ marginBottom: "12px" }}>Preview Image</label>
                  <div className={locationStyles.fieldValueWrapper}>
                    <div 
                      className={locationStyles.detailImageContainer} 
                      onClick={() => document.getElementById("catDetailImageInput").click()}
                    >
                      {selectedCategory?.image ? (
                        <div className={locationStyles.detailImageWrapper}>
                          <img
                            src={selectedCategory.image}
                            alt="Preview"
                            className={locationStyles.detailPreviewImg}
                          />
                          <div className={locationStyles.imageEditOverlay}>
                            <Upload size={20} />
                            <span>Change Image</span>
                          </div>
                        </div>
                      ) : (
                        <div className={locationStyles.detailImageFallback}>
                          <Tag size={48} color="#a3aed0" />
                          <span>Upload Image</span>
                        </div>
                      )}
                      <input id="catDetailImageInput" type="file" hidden accept="image/*" onChange={handleImageUpdate} />
                    </div>
                  </div>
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
      {isLoading && <Loader fullPage={true} text="Loading Categories..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Category</h1>

        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={commonStyles.searchInput}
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
            />
          </div>

          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {appliedFilters.type && <div className={commonStyles.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div className={commonStyles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                <div className={commonStyles.filterPopup}>
                  <div className={commonStyles.popupHeader}>
                    <span>Filter By Type</span>
                    <X size={14} className={commonStyles.cursorPointer} onClick={() => setShowFilters(false)} />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Category Type</label>
                      <select
                        value={tempFilters.type}
                        onChange={(e) => setTempFilters(prev => ({ ...prev, type: e.target.value }))}
                      >
                        <option value="">All Types</option>
                        <option value="service">Service</option>
                        <option value="product">Product</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>Reset</button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>Apply</button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          <div className={commonStyles.relative}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div className={commonStyles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                <div className={commonStyles.colDropdown}>
                  <div className={commonStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X size={14} className={commonStyles.cursorPointer} onClick={() => setShowColManager(false)} />
                  </div>
                  <div className={commonStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          style={{ accentColor: '#ee5d50' }}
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
            className={commonStyles.secondaryBtn}
            onClick={() => {
              setSelectedCategory(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Category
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
              setPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className={commonStyles.card}>
        <div className={commonStyles.responsiveTable}>
          <Table columns={dynamicColumns} data={categories} />
        </div>

        {totalPages >= 1 && (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={pagination.total || categories.length}
            onPageChange={setPage}
            itemName="categories"
          />
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedCategory(null);
        }}
        title="Add New Category"
      >
        <CategoryForm
          onClose={() => {
            setIsModalOpen(false);
            setSelectedCategory(null);
          }}
          onSuccess={() => queryClient.invalidateQueries(["categories"])}
        />
      </Modal>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && categoryToDeactivate && (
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
                  Deactivating this category will affect other dependent records. Please review the impact below.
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
                                        <ul style={{ margin: "4px 0 0 0", paddingLeft: "16px" }}>
                                          {subVal.map((item, i) => (
                                            <li key={i} style={{ marginBottom: "2px", wordBreak: "break-word" }}>{renderItem(item)}</li>
                                          ))}
                                        </ul>
                                     </li>
                                   );
                                 }
                                 return (
                                   <li key={subKey} style={{ marginBottom: "4px", wordBreak: "break-word" }}>
                                     <strong style={{textTransform: "capitalize", color: "#475569"}}>{subKey.replace(/([A-Z])/g, ' $1').trim()}:</strong> {renderItem(subVal)}
                                   </li>
                                 );
                               })}
                             </ul>
                           )}
                        </div>
                      )}
                    </div>
                  );
                  })}
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "center", padding: "20px" }}>
                  <Loader2 className={usersStyles.spin} size={24} color="#94a3b8" />
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", borderTop: "1px solid #e2e8f0", paddingTop: "16px" }}>
              <button
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
                onClick={() => setDiagnosisModalOpen(false)}
              >
                Cancel
              </button>
              <button
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: (!diagnosisData) ? "#fca5a5" : "#ef4444",
                  color: "#fff",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px"
                }}
                disabled={!diagnosisData || isCheckingDiagnosis}
                onClick={async () => {
                  try {
                    await updateCategoryStatusAPI(categoryToDeactivate._id, { isActive: false, confirmed: true }, false);
                    queryClient.invalidateQueries(["categories"]);
                    setDiagnosisModalOpen(false);
                  } catch (err) {
                    console.error("Deactivation failed", err);
                  }
                }}
              >
                {isCheckingDiagnosis ? <Loader2 size={18} className={usersStyles.spin} /> : "Proceed with Deactivation"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ManageCategory;
