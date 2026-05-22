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
  UserCheck
} from "lucide-react";
import {
  fetchCategories,
  removeCategory,
  updateCategory,
  toggleCategoryStatus
} from "../../services/categoryServices";
import { uploadLocationImage } from "../../services/locationServices";
import { exportToCSV } from "../../utils/exportUtils";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import CategoryForm from "./CategoryForm";
import styles from "./manageCategory.module.css";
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
  const [limit] = useState(10);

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
    mutationFn: ({ id, currentStatus }) => toggleCategoryStatus(id, currentStatus),
    onSuccess: () => {
      queryClient.invalidateQueries(["categories"]);
    },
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
    exportToCSV(categories, "Categories_Report", visibleKeys);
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
            <img src={row.image} alt="" className={styles.categoryCircleImg} />
          ) : (
            <div className={styles.categoryFallbackIcon}><Tag size={18} /></div>
          )
        );
      } else if (key === "label") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => {
              setSelectedCategory(row);
              setView("detail");
            }}
          >
            {row.label}
          </span>
        );
      } else if (key === "type") {
        config.render = (row) => (
          <span className={styles.statusActive} style={{ textTransform: 'capitalize' }}>
            {row.type}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => (
          <span className={row.isActive ? styles.statusActive : styles.statusInactive}>
            {row.isActive ? "Active" : "Inactive"}
          </span>
        );
      }
      cols.push(config);
    });

    cols.push({
      header: "ACTIONS",
      key: "actions",
      render: (row) => (
        <div className={styles.actionGroup}>
          <button
            className={usersStyles.deleteBtn}
            onClick={() => {
              setSelectedCategory(row);
              setView("detail");
            }}
          >
            <Pencil size={18} color="#4f46e5" />
          </button>
          <button
            className={usersStyles.deleteBtn}
            onClick={() => {
              if (window.confirm(`Are you sure you want to ${row.isActive ? 'deactivate' : 'activate'} this category?`)) {
                statusMutation.mutate({ id: row._id, currentStatus: row.isActive });
              }
            }}
          >
            {row.isActive ? (
              <Trash2 size={18} color="#ee5d50" />
            ) : (
              <UserCheck size={18} color="#1089CB" />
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
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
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
                            <textarea
                              className={locationStyles.inlineInput}
                              style={{ minHeight: '60px', padding: '8px' }}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                            />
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
                  <div className={locationStyles.fieldValueWrapper} style={{ width: "100%", maxWidth: "400px" }}>
                    <div 
                      className={styles.detailImageContainer} 
                      onClick={() => document.getElementById("catDetailImageInput").click()}
                    >
                      {selectedCategory?.image ? (
                        <div className={styles.detailImageWrapper}>
                          <img
                            src={selectedCategory.image}
                            alt="Preview"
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
    <div className={styles.container}>
      {isLoading && <Loader fullPage={true} text="Loading Categories..." />}

      <div className={styles.tableHeaderSection}>
        <h1 className={styles.tableTitle}>Category</h1>

        <div className={styles.rightActions}>
          <div className={styles.searchWrapper}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={styles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
            />
          </div>

          <div className={styles.relative}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {appliedFilters.type && <div className={usersStyles.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div className={styles.invisibleOverlay} onClick={() => setShowFilters(false)} />
                <div className={styles.filterPopup}>
                  <div className={styles.popupHeader}>
                    <span>Filter By Type</span>
                    <X size={14} className={styles.cursorPointer} onClick={() => setShowFilters(false)} />
                  </div>
                  <div className={styles.popupBody}>
                    <div className={styles.inputBox}>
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
                  <div className={styles.popupFooter}>
                    <button className={styles.resetBtn} onClick={handleResetFilters}>Reset</button>
                    <button className={styles.applyBtn} onClick={handleApplyFilters}>Apply</button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={styles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          <div className={styles.relative}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div className={styles.invisibleOverlay} onClick={() => setShowColManager(false)} />
                <div className={styles.colDropdown}>
                  <div className={styles.popupHeader}>
                    <span>Manage Columns</span>
                    <X size={14} className={styles.cursorPointer} onClick={() => setShowColManager(false)} />
                  </div>
                  <div className={styles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={styles.colOption}>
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
            className={styles.secondaryBtn}
            onClick={() => {
              setSelectedCategory(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Category
          </button>
        </div>
      </div>

      <div className={styles.tableCard}>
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
        <Table columns={dynamicColumns} data={categories} />

        {totalPages > 1 && (
          <div className={styles.pagination}>
            <span className={styles.entryText}>
              Showing page <b>{page}</b> of <b>{totalPages}</b>
            </span>
            <button
              disabled={page === 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedCategory ? "Edit Category" : "Add New Category"}
      >
        <CategoryForm
          editData={selectedCategory}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries(["categories"]);
          }}
        />
      </Modal>
    </div>
  );
};

export default ManageCategory;
