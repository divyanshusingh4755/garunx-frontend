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
} from "lucide-react";
import { fetchComponents, removeComponent, updateComponent, toggleComponentStatus } from "../../services/productServices";
import { fetchCategories } from "../../services/categoryServices";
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
    mutationFn: ({ id, currentStatus }) => {
      const componentId = typeof id === "object" ? (id?.$oid || id?._id || id) : id;
      return toggleComponentStatus(componentId, currentStatus);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["components"]);
    },
  });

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
            onClick={() => {
              const id = row._id?.$oid || row._id;
              if (window.confirm(`Are you sure you want to ${row.isActive !== false ? 'deactivate' : 'activate'} this component?`)) {
                statusMutation.mutate({ id, currentStatus: row.isActive !== false });
              }
            }}
          >
            {row.isActive !== false ? (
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
