import PermissionGuard from "../../components/RBAC/PermissionGuard";
import listing from "../../styles/listing.module.css";
import axiosInstance from "../../api/axiosInstance";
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
  AlertTriangle,
} from "lucide-react";
import { updateCategory, updateCategoryStatusAPI } from "../../services/categoryServices";
import { uploadLocationImage } from "../../services/locationServices";
import Loader from "../../components/UI/Loader/Loader";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import CategoryForm from "./CategoryForm";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./manageCategory.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import usersStyles from "../Users/users.module.css"; // Reuse some layout styles
import locationStyles from "./categoryDetail.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const MASTER_COLUMN_CONFIGS = {
  image: {
    header: "IMG",
    key: "image",
    render: (row) =>
      row.image ? (
        <img src={row.image} alt="" className={styles.categoryCircleImg} />
      ) : (
        <div className={styles.categoryFallbackIcon}>
          <Tag size={18} />
        </div>
      ),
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
  const limit = 17;

  // Diagnosis Modal states
  const [diagnosisModalOpen, setDiagnosisModalOpen] = useState(false);
  const [isCheckingDiagnosis, setIsCheckingDiagnosis] = useState(false);
  const [diagnosisData, setDiagnosisData] = useState(null);
  const [categoryToDeactivate, setCategoryToDeactivate] = useState(null);

  // Search & Filter States
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    type: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    type: "",
  });

  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, searchTerm: value }));
      setTempFilters((previous) => ({ ...previous, searchTerm: value }));
      setPage(1);
    },
  });

  // Edit States for Inline Editing
  const [editingField, setEditingField] = useState(null);
  const [uploadingDetailImage, setUploadingDetailImage] = useState(false);
  const [editValue, setEditValue] = useState("");

  const [visibleKeys, setVisibleKeys] = useState(["image", "label", "value", "type", "status"]);

  const handleApplyFilters = () => {
    const searchTerm = quickSearch.trim();
    submitSearch(searchTerm);
    const nextFilters = { ...tempFilters, searchTerm };
    setAppliedFilters(nextFilters);
    setTempFilters(nextFilters);
    setPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    const reset = { searchTerm: "", type: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setPage(1);
    setShowFilters(false);
  };

  const {
    data: apiResponse,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "categories",
      appliedFilters.type,
      appliedFilters.searchTerm,
      activeStatus,
      page,
      limit,
    ],
    queryFn: () =>
      axiosInstance
        .get("/category/admin", {
          params: {
            searchTerm: appliedFilters.searchTerm || undefined,
            type: appliedFilters.type || undefined,
            isActive:
              activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
            page,
            limit,
          },
        })
        .then(({ data }) => data),
  });

  // Handle various API return structures
  const categories = useMemo(() => {
    // Filter locally if backend doesn't filter
    const list = Array.isArray(apiResponse)
      ? apiResponse
      : apiResponse?.categories || apiResponse?.data || [];
    if (activeStatus === "Active") {
      return list.filter((c) => c.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((c) => c.isActive === false);
    }
    return list;
  }, [apiResponse, activeStatus]);

  const pagination = useMemo(() => {
    return { total: apiResponse?.total ?? 0 };
  }, [apiResponse]);

  const totalPages = Math.max(1, apiResponse?.totalPages ?? 1);
  useEffect(() => {
    if (!isLoading && page > totalPages) setPage(totalPages);
  }, [isLoading, page, totalPages]);

  // Mutations
  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateCategoryStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err) => {
      console.error("Status update failed:", err);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateCategory(selectedCategory?._id, payload),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      const newDoc = updatedData?.data || updatedData;
      setSelectedCategory(newDoc);
      setEditingField(null);
    },
  });

  const handleInlineSave = (key) => {
    if (!selectedCategory || updateMutation.isPending || uploadingDetailImage) return;
    const payload = { [key]: key === "label" ? editValue.trim() : editValue };
    if (key === "label" && !payload.label) return toast.error("Label is required");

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
    e.target.value = "";
    if (!file || uploadingDetailImage || updateMutation.isPending) return;
    setUploadingDetailImage(true);
    try {
      const res = await uploadLocationImage(file);
      const url =
        res?.url ||
        res?.data?.url ||
        res?.imageUrl ||
        (typeof res?.data === "string" ? res.data : "");
      if (!url) return toast.error("Upload did not return an image URL");
      if (url && selectedCategory) {
        await updateMutation.mutateAsync({ image: url });
      }
    } catch (err) {
      console.error("Image update failed:", err);
    } finally {
      setUploadingDetailImage(false);
    }
  };

  const selection = useListingSelection(
    categories,
    JSON.stringify([page, activeStatus, appliedFilters]),
    isLoading || isFetching || error,
  );
  const handleExport = () =>
    selection.runExport("/category/export", "categoryIds", "Categories_Report");

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
        const config = { ...MASTER_COLUMN_CONFIGS[key] };
        if (!config.key) return;

        if (key === "image") {
          config.render = (row) =>
            row.image ? (
              <img src={row.image} alt="" className={commonStyles.categoryCircleImg} />
            ) : (
              <div className={commonStyles.categoryFallbackIcon}>
                <Tag size={18} />
              </div>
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
            <span className={commonStyles.cellText} style={{ textTransform: "capitalize" }}>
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
          config.render = (row) => <span className={commonStyles.cellText}>{row[key]}</span>;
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
          <PermissionGuard capability="category.status">
            <button
              className={commonStyles.deleteBtn}
              onClick={async () => {
                if (row.isActive) {
                  // Deactivating -> Needs diagnosis
                  setCategoryToDeactivate(row);
                  setIsCheckingDiagnosis(true);
                  try {
                    const res = await updateCategoryStatusAPI(
                      row._id,
                      { isActive: false, confirmed: false },
                      true,
                    );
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
          </PermissionGuard>
        </div>
      ),
    });
    return cols;
  }, [visibleKeys, statusMutation]);

  // --- 5. Detail View Render ---
  if (view === "detail" && selectedCategory) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div className={locationStyles.tableHeaderSection}>
            <button
              type="button"
              className={locationStyles.back}
              disabled={updateMutation.isPending || uploadingDetailImage}
              onClick={() => {
                setEditingField(null);
                setView("list");
              }}
            >
              <ArrowLeft size={16} /> Back
            </button>
            <h1 className={locationStyles.tableTitle}>Category Detail</h1>
          </div>
          <div className={locationStyles.tabNav}>
            <span className={locationStyles.activeTab}>Details</span>
          </div>
          <div className={locationStyles.detailsContentWrapper}>
            <div className={locationStyles.detailViewContainer}>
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
                  className={`${locationStyles.detailRow} ${field.key === "description" ? locationStyles.fullRow : ""}`}
                >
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
                            <div className={locationStyles.richEditor}>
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
                          <div className={locationStyles.editActions}>
                            <PermissionGuard capability="category.update">
                              <button
                                type="button"
                                aria-label={`Save ${field.label}`}
                                className={locationStyles.saveIcon}
                                disabled={updateMutation.isPending || uploadingDetailImage}
                                onClick={() => handleInlineSave(field.key)}
                              >
                                <Check size={16} />
                              </button>
                            </PermissionGuard>
                            <button
                              type="button"
                              aria-label={`Cancel ${field.label}`}
                              className={locationStyles.cancelIcon}
                              disabled={updateMutation.isPending}
                              onClick={() => setEditingField(null)}
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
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
                            <PermissionGuard capability="category.update">
                              <button
                                type="button"
                                aria-label={`Edit ${field.label}`}
                                className={locationStyles.editIconSmall}
                                disabled={updateMutation.isPending || uploadingDetailImage}
                                onClick={() => {
                                  setEditingField(field.key);
                                  setEditValue(selectedCategory[field.key] ?? "");
                                }}
                              >
                                <Pencil size={14} />
                              </button>
                            </PermissionGuard>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className={`${locationStyles.detailRow} ${locationStyles.imageRow}`}>
                <div className={locationStyles.inlineRowWrapper}>
                  <span className={locationStyles.fieldLabel}>Preview Image</span>
                  <div className={locationStyles.fieldValueWrapper}>
                    <button
                      type="button"
                      aria-label="Change category image"
                      className={locationStyles.detailImageContainer}
                      disabled={uploadingDetailImage || updateMutation.isPending || !!editingField}
                      onClick={() => document.getElementById("catDetailImageInput").click()}
                    >
                      {uploadingDetailImage ? (
                        <span className={locationStyles.detailImageFallback}>Uploading...</span>
                      ) : selectedCategory.image ? (
                        <span className={locationStyles.detailImageWrapper}>
                          <img
                            src={selectedCategory.image}
                            alt="Category preview"
                            className={locationStyles.detailPreviewImg}
                          />
                          <span className={locationStyles.imageEditOverlay}>
                            <Upload size={20} />
                            Change Image
                          </span>
                        </span>
                      ) : (
                        <span className={locationStyles.detailImageFallback}>
                          <Tag size={40} />
                          Upload Image
                        </span>
                      )}
                    </button>
                    <input
                      id="catDetailImageInput"
                      type="file"
                      hidden
                      accept="image/*"
                      onChange={handleImageUpdate}
                    />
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
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Categories..." />}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Category</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search categories"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={14} /> Filter
              {appliedFilters.type && <div className={commonStyles.activeFilterDot} />}
            </button>
            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={`${commonStyles.filterPopup} ${listing.filterPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <span>Filter By Type</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Category Type</label>
                      <select
                        value={tempFilters.type}
                        onChange={(e) =>
                          setTempFilters((prev) => ({ ...prev, type: e.target.value }))
                        }
                      >
                        <option value="">All Types</option>
                        <option value="service">Service</option>
                        <option value="product">Product</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>
                      Reset
                    </button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capabilities={["category.read", "category.export"]} match="ALL">
            <button
              className={commonStyles.secondaryBtn}
              onClick={handleExport}
              disabled={selection.disabled}
              title="Select records to export"
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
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
                <div className={`${commonStyles.colDropdown} ${listing.columnPopup}`}>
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
                          style={{ accentColor: "#ee5d50" }}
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

          <PermissionGuard capability="category.create">
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setSelectedCategory(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Category
            </button>
          </PermissionGuard>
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

      <div className={`${commonStyles.card} ${listing.card}`}>
        {error && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            columns={[selection.column, ...dynamicColumns]}
            loading={isLoading}
            data={categories}
          />
        </div>

        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={pagination.total}
              onPageChange={setPage}
              itemName="categories"
            />
          </div>
        )}
      </div>

      <PermissionGuard capability="category.create">
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedCategory(null);
          }}
          title="Add New Category"
          compact
        >
          <CategoryForm
            onClose={() => {
              setIsModalOpen(false);
              setSelectedCategory(null);
            }}
            onSuccess={() => queryClient.invalidateQueries({ queryKey: ["categories"] })}
          />
        </Modal>
      </PermissionGuard>

      {/* Diagnosis Modal */}
      {diagnosisModalOpen && categoryToDeactivate && (
        <PermissionGuard capability="category.status">
          <Modal
            isOpen={diagnosisModalOpen}
            onClose={() => setDiagnosisModalOpen(false)}
            title="Deactivation Impact Analysis"
          >
            <div style={{ padding: "16px 24px", maxWidth: "650px", width: "100%" }}>
              <div
                style={{
                  display: "flex",
                  gap: "16px",
                  marginBottom: "20px",
                  alignItems: "flex-start",
                  background: "#fef2f2",
                  padding: "16px",
                  borderRadius: "12px",
                  border: "1px solid #fee2e2",
                }}
              >
                <div
                  style={{
                    background: "#fee2e2",
                    padding: "10px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AlertTriangle size={24} color="#ef4444" />
                </div>
                <div>
                  <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                    Warning: Action Required
                  </h3>
                  <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                    Deactivating this category will affect other dependent records. Please review
                    the impact below.
                  </p>
                </div>
              </div>

              <div
                style={{
                  background: "#f8fafc",
                  padding: "20px",
                  borderRadius: "12px",
                  marginBottom: "24px",
                  border: "1px solid #e2e8f0",
                  maxHeight: "400px",
                  overflowY: "auto",
                }}
              >
                <h4
                  style={{
                    fontSize: "15px",
                    fontWeight: 600,
                    color: "#334155",
                    marginBottom: "16px",
                    paddingBottom: "10px",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  Dependency Impact Analysis
                </h4>

                {diagnosisData ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {Object.entries(diagnosisData)
                      .filter(([k]) => k !== "success" && k !== "message" && k !== "status")
                      .map(([key, val]) => {
                        const lowerKey = key.toLowerCase();
                        if (lowerKey.includes("count")) return null;

                        const renderItem = (item) => {
                          if (typeof item === "string" || typeof item === "number") return item;
                          if (typeof item === "object" && item !== null) {
                            return (
                              item.name ||
                              item.title ||
                              item.firstName ||
                              item.serviceName ||
                              item.packageName ||
                              item.tierName ||
                              item.city ||
                              item.location ||
                              item._id ||
                              JSON.stringify(item)
                            );
                          }
                          return String(item);
                        };

                        let hasContent = false;
                        if (Array.isArray(val)) {
                          hasContent = val.length > 0;
                        } else if (typeof val === "object" && val !== null) {
                          const objEntries = Object.entries(val).filter(
                            ([subKey]) => !subKey.toLowerCase().includes("count"),
                          );
                          hasContent = objEntries.some(([, subVal]) => {
                            if (Array.isArray(subVal)) return subVal.length > 0;
                            return !!subVal;
                          });
                        }
                        if (!hasContent) return null;

                        return (
                          <div
                            key={key}
                            style={{
                              background: "#fff",
                              padding: "12px 16px",
                              borderRadius: "8px",
                              border: "1px solid #cbd5e1",
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 600,
                                color: "#475569",
                                textTransform: "capitalize",
                                marginBottom:
                                  Array.isArray(val) || typeof val === "object" ? "8px" : "0",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                              }}
                            >
                              <span>{key.replace(/([A-Z])/g, " $1").trim()}</span>
                              {!Array.isArray(val) && typeof val !== "object" && (
                                <span
                                  style={{
                                    color: "#ef4444",
                                    fontWeight: 700,
                                    background: "#fef2f2",
                                    padding: "2px 8px",
                                    borderRadius: "12px",
                                    fontSize: "13px",
                                  }}
                                >
                                  {String(val)}
                                </span>
                              )}
                            </div>

                            {(Array.isArray(val) || typeof val === "object") && val !== null && (
                              <div
                                style={{
                                  padding: "10px",
                                  background: "#f1f5f9",
                                  borderRadius: "6px",
                                  fontSize: "13px",
                                  color: "#334155",
                                }}
                              >
                                {Array.isArray(val) ? (
                                  val.length > 0 ? (
                                    <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                      {val.map((item, i) => (
                                        <li
                                          key={i}
                                          style={{ marginBottom: "4px", wordBreak: "break-word" }}
                                        >
                                          {renderItem(item)}
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span style={{ color: "#94a3b8", fontStyle: "italic" }}>
                                      None
                                    </span>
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
                                            <strong
                                              style={{
                                                textTransform: "capitalize",
                                                color: "#475569",
                                              }}
                                            >
                                              {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                            </strong>
                                            <ul
                                              style={{ margin: "4px 0 0 0", paddingLeft: "16px" }}
                                            >
                                              {subVal.map((item, i) => (
                                                <li
                                                  key={i}
                                                  style={{
                                                    marginBottom: "2px",
                                                    wordBreak: "break-word",
                                                  }}
                                                >
                                                  {renderItem(item)}
                                                </li>
                                              ))}
                                            </ul>
                                          </li>
                                        );
                                      }
                                      return (
                                        <li
                                          key={subKey}
                                          style={{ marginBottom: "4px", wordBreak: "break-word" }}
                                        >
                                          <strong
                                            style={{
                                              textTransform: "capitalize",
                                              color: "#475569",
                                            }}
                                          >
                                            {subKey.replace(/([A-Z])/g, " $1").trim()}:
                                          </strong>{" "}
                                          {renderItem(subVal)}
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

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "16px",
                }}
              >
                <button
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: "#fff",
                    color: "#475569",
                    fontWeight: 600,
                    cursor: "pointer",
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
                    background: !diagnosisData ? "#fca5a5" : "#ef4444",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                  disabled={!diagnosisData || isCheckingDiagnosis}
                  onClick={async () => {
                    try {
                      await updateCategoryStatusAPI(
                        categoryToDeactivate._id,
                        { isActive: false, confirmed: true },
                        false,
                      );
                      queryClient.invalidateQueries({ queryKey: ["categories"] });
                      setDiagnosisModalOpen(false);
                    } catch (err) {
                      console.error("Deactivation failed", err);
                    }
                  }}
                >
                  {isCheckingDiagnosis ? (
                    <Loader2 size={18} className={usersStyles.spin} />
                  ) : (
                    "Proceed with Deactivation"
                  )}
                </button>
              </div>
            </div>
          </Modal>
        </PermissionGuard>
      )}
    </div>
  );
};

export default ManageCategory;
