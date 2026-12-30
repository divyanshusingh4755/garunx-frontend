import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  Pencil,
  Loader2,
  Filter,
  Download,
  X,
  Check,
  ArrowLeft,
  Settings2,
  Layers,
  Upload,
  UserCheck,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import {
  fetchAdminComponents,
  updateComponent,
  updateProductStatusAPI,
} from "../../services/productServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchServices } from "../../services/serviceServices";
import { fetchItems } from "../../services/itemServices";
import { uploadLocationImage } from "../../services/locationServices";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import ComponentForm from "./ProductForm"; // This import ProductForm from "./ProductForm";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./manageProduct.module.css";
import locationStyles from "../../styles/catalogDetail.module.css";
import usersStyles from "../Users/users.module.css";
import listing from "../../styles/listing.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  return obj._id || obj.id || obj.$oid || String(obj);
};

const resolveImpactName = (item, key, servicesMap = {}) => {
  if (!item) return null;

  if (typeof item === "string") {
    if (/^[0-9a-fA-F]{24}$/.test(item)) {
      return servicesMap[item] || null;
    }
    return item;
  }

  let resolvedName =
    item.name ||
    item.title ||
    item.tierName ||
    item.locationName ||
    item.packageName ||
    item.serviceName;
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
  name: { header: "COMPONENT NAME", key: "name", sortable: false },
  categoryName: { header: "CATEGORY", key: "categoryName", sortable: false },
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
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    category: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    category: "",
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
    const reset = { searchTerm: "", category: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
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
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "components",
      appliedFilters.category,
      appliedFilters.searchTerm,
      activeStatus,
      page,
    ],
    queryFn: () =>
      fetchAdminComponents({
        categoryId: appliedFilters.category || undefined,
        searchTerm: appliedFilters.searchTerm || undefined,
        isActive:
          activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
        page,
        limit: 17,
      }),

    retry: 1,
    refetchOnWindowFocus: false,
  });

  // --- 1.1 Fetch Categories for Mapping ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForMapping"],
    queryFn: () => fetchCategories({}),
  });

  const categoriesMap = useMemo(() => {
    let list = [];
    if (Array.isArray(categoriesRes)) list = categoriesRes;
    else if (Array.isArray(categoriesRes?.data?.data)) list = categoriesRes.data.data;
    else if (Array.isArray(categoriesRes?.data?.categories)) list = categoriesRes.data.categories;
    else if (Array.isArray(categoriesRes?.categories)) list = categoriesRes.categories;
    else if (Array.isArray(categoriesRes?.data)) list = categoriesRes.data;

    const map = {};
    list.forEach((cat) => {
      map[cat._id] = cat.label || cat.name;
    });
    return map;
  }, [categoriesRes]);

  const { data: servicesRes } = useQuery({
    queryKey: ["allServicesForMapping"],
    queryFn: () => fetchServices({}),
  });

  const servicesMap = useMemo(() => {
    const list = Array.isArray(servicesRes)
      ? servicesRes
      : servicesRes?.services || servicesRes?.data || [];
    const map = {};
    list.forEach((svc) => {
      map[svc._id || svc.id] = svc.name || svc.title || svc.serviceName;
    });
    return map;
  }, [servicesRes]);

  // --- 1.3 Fetch Items for Bundles ---
  const { data: itemsRes } = useQuery({
    queryKey: ["componentItems"],
    queryFn: () => fetchItems(),
  });

  const itemsList = useMemo(() => {
    if (!itemsRes) return [];
    if (Array.isArray(itemsRes)) return itemsRes;
    if (Array.isArray(itemsRes?.data)) return itemsRes.data;
    if (Array.isArray(itemsRes?.data?.data)) return itemsRes.data.data;
    return [];
  }, [itemsRes]);

  const components = useMemo(() => {
    let list = [];
    if (Array.isArray(apiResponse)) {
      list = apiResponse;
    } else if (Array.isArray(apiResponse?.data)) {
      list = apiResponse.data;
    } else if (Array.isArray(apiResponse?.data?.data)) {
      list = apiResponse.data.data;
    }

    if (activeStatus === "Active") {
      list = list.filter((p) => p.isActive !== false);
    } else if (activeStatus === "Inactive") {
      list = list.filter((p) => p.isActive === false);
    }

    return list.map((item) => {
      const catId = item.categoryId || item.category;
      let catName = "---";

      if (typeof catId === "object" && catId !== null) {
        catName = catId.label || catId.name || catId._id;
      } else if (categoriesMap[catId]) {
        catName = categoriesMap[catId];
      } else {
        catName = catId || "---";
      }

      return {
        ...item,
        categoryName: catName,
      };
    });
  }, [apiResponse, activeStatus, categoriesMap]);

  const totalPagesCount = Math.max(1, apiResponse?.totalPages ?? 1);
  const showPagination = true;
  useEffect(() => {
    if (apiResponse && !isFetching && page > totalPagesCount) setPage(totalPagesCount);
  }, [apiResponse, isFetching, page, totalPagesCount]);

  // --- 2. Mutations ---
  const updateMutation = useMutation({
    mutationFn: (payload) => {
      const componentId = selectedComponent?._id?.$oid || selectedComponent?._id;
      return updateComponent(componentId, payload);
    },
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries({ queryKey: ["components"] });
      const newDoc = updatedData?.data || updatedData;
      setSelectedComponent(newDoc);
      setEditingField(null);
    },
    onError: (error) => toast.error(error.response?.data?.message || "Unable to save changes"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, payload }) => updateProductStatusAPI(id, payload, false),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["components"] });
      setDiagnosisModalOpen(false);
    },
  });

  const handleToggleStatus = useCallback(
    async (row) => {
      if (row.isActive !== false) {
        // Deactivating -> Needs diagnosis first
        try {
          setIsCheckingDiagnosis(true);
          const res = await updateProductStatusAPI(
            findId(row),
            { isActive: false, confirmed: false },
            true,
          );
          setDiagnosisData(res.data || res);
          setComponentToDeactivate(row);
          setDiagnosisModalOpen(true);
        } catch (err) {
          toast.error(
            err.response?.data?.message || err.message || "Unable to check component status",
          );
        } finally {
          setIsCheckingDiagnosis(false);
        }
      } else {
        // Activating -> direct confirmation
        if (window.confirm("Are you sure you want to activate this component?")) {
          statusMutation.mutate({ id: findId(row), payload: { isActive: true, confirmed: true } });
        }
      }
    },
    [statusMutation],
  );

  // --- 3. Handlers ---
  const selection = useListingSelection(
    components,
    JSON.stringify([page, appliedFilters, activeStatus]),
    isFetching || isError || statusMutation.isPending || isCheckingDiagnosis,
  );
  const handleExport = () =>
    selection.runExport("/component/export", "componentIds", "Components_Report");

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleInlineSave = (key) => {
    if (!selectedComponent || updateMutation.isPending) return;
    const payloadKey = key === "categoryName" ? "categoryId" : key;
    const payload = {
      [payloadKey]:
        key === "isRemovable" || key === "isBundled"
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
          <span className={row.isActive ? usersStyles.statusActive : usersStyles.statusInactive}>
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
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => {
              setSelectedComponent(row);
              setView("detail");
            }}
          >
            <Pencil size={16} />
          </button>
          <PermissionGuard capability="component.status">
            <button
              className={commonStyles.deleteBtn}
              onClick={() => handleToggleStatus(row)}
              disabled={isCheckingDiagnosis && componentToDeactivate?._id === row._id}
            >
              {isCheckingDiagnosis && componentToDeactivate?._id === row._id ? (
                <Loader2 size={16} className="gx-spin" />
              ) : row.isActive !== false ? (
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
  }, [visibleKeys, handleToggleStatus, isCheckingDiagnosis, componentToDeactivate]);

  // --- 5. Detail View Render ---
  if (view === "detail" && selectedComponent) {
    return (
      <div className={locationStyles.container}>
        <div className={locationStyles.tableCard}>
          <div className={locationStyles.detailHeader}>
            <button
              onClick={() => {
                setEditingField(null);
                setView("list");
              }}
              className={commonStyles.backBtn}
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
                {
                  label: "Removable",
                  key: "isRemovable",
                  value: selectedComponent?.isRemovable ? "Yes" : "No",
                },
                {
                  label: "Bundled",
                  key: "isBundled",
                  value: selectedComponent?.isBundled ? "Yes" : "No",
                },
                {
                  label: "Bundled Items",
                  key: "items",
                  value: selectedComponent?.items || [],
                  type: "items",
                },
                {
                  label: "Description",
                  key: "description",
                  value: selectedComponent?.description,
                  type: "html",
                },
              ].map((field) => (
                <div
                  key={field.key}
                  className={`${locationStyles.detailRow} ${["description", "items"].includes(field.key) ? locationStyles.fullRow : ""}`}
                >
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>{field.label}</label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div
                          className={locationStyles.editInputGroup}
                          style={
                            field.key === "description" || field.key === "items"
                              ? { alignItems: "flex-start" }
                              : {}
                          }
                        >
                          {field.type === "html" ? (
                            <div style={{ flex: 1, marginRight: "10px", background: "#fff" }}>
                              <RichTextEditor
                                value={editValue}
                                onChange={(html) => setEditValue(html)}
                              />
                            </div>
                          ) : field.type === "items" ? (
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                                maxHeight: "150px",
                                overflowY: "auto",
                                padding: "10px",
                                border: "1px solid #ddd",
                                borderRadius: "8px",
                                background: "#fcfcfc",
                                flex: 1,
                                marginRight: "10px",
                              }}
                            >
                              {itemsList.length === 0 ? (
                                <span style={{ fontSize: "13px", color: "#888" }}>
                                  No items available
                                </span>
                              ) : (
                                itemsList.map((item) => {
                                  const isChecked = (
                                    Array.isArray(editValue) ? editValue : []
                                  ).includes(item._id);
                                  return (
                                    <label
                                      key={item._id}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "10px",
                                        cursor: "pointer",
                                        fontSize: "14px",
                                        color: "#333",
                                        padding: "4px 0",
                                        margin: 0,
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={(e) => {
                                          if (e.target.checked) {
                                            setEditValue([
                                              ...(Array.isArray(editValue) ? editValue : []),
                                              item._id,
                                            ]);
                                          } else {
                                            setEditValue(
                                              (Array.isArray(editValue) ? editValue : []).filter(
                                                (id) => id !== item._id,
                                              ),
                                            );
                                          }
                                        }}
                                        style={{ width: "16px", height: "16px", cursor: "pointer" }}
                                      />
                                      <span>{item.name}</span>
                                    </label>
                                  );
                                })
                              )}
                            </div>
                          ) : field.key === "categoryName" ? (
                            <select
                              className={locationStyles.inlineSelect}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                            >
                              <option value="">Select Category</option>
                              {Object.entries(categoriesMap).map(([id, name]) => (
                                <option key={id} value={id}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          ) : field.key === "isRemovable" || field.key === "isBundled" ? (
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
                          <PermissionGuard capability="component.update">
                            <button
                              type="button"
                              aria-label="Save field"
                              className={locationStyles.saveIcon}
                              disabled={updateMutation.isPending}
                              onClick={() => handleInlineSave(field.key)}
                              style={
                                field.key === "description" || field.key === "items"
                                  ? { marginTop: "10px" }
                                  : {}
                              }
                            >
                              <Check size={16} />
                            </button>
                          </PermissionGuard>
                          <button
                            type="button"
                            aria-label="Cancel field"
                            className={locationStyles.cancelIcon}
                            disabled={updateMutation.isPending}
                            onClick={() => setEditingField(null)}
                            style={
                              field.key === "description" || field.key === "items"
                                ? { marginTop: "10px" }
                                : {}
                            }
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className={locationStyles.valueWithIcon}>
                          {field.type === "html" ? (
                            <div
                              className={locationStyles.fieldValue}
                              dangerouslySetInnerHTML={{ __html: field.value || "---" }}
                            />
                          ) : field.type === "items" ? (
                            <span className={locationStyles.fieldValue}>
                              {Array.isArray(field.value) && field.value.length > 0
                                ? field.value
                                    .map(
                                      (itemId) =>
                                        itemsList.find((i) => i._id === itemId)?.name || itemId,
                                    )
                                    .join(", ")
                                : "No items selected"}
                            </span>
                          ) : (
                            <span className={locationStyles.fieldValue}>
                              {field.value || "---"}
                            </span>
                          )}
                          <PermissionGuard capability="component.update">
                            <button
                              type="button"
                              aria-label="Edit field"
                              className={locationStyles.editIconSmall}
                              disabled={updateMutation.isPending}
                              onClick={() => {
                                setEditingField(field.key);
                                setEditValue(
                                  field.type === "html"
                                    ? field.value || ""
                                    : field.type === "items"
                                      ? Array.isArray(field.value)
                                        ? field.value
                                        : []
                                      : field.key === "categoryName"
                                        ? String(
                                            findId(
                                              selectedComponent.categoryId ||
                                                selectedComponent.category,
                                            ) || "",
                                          )
                                        : String(selectedComponent[field.key] ?? ""),
                                );
                              }}
                            >
                              <Pencil size={14} />
                            </button>
                          </PermissionGuard>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className={locationStyles.imageSectionBottom}>
              <label className={locationStyles.fieldLabel}>Component Image</label>
              <div
                className={locationStyles.detailImageContainer}
                onClick={() => document.getElementById("compDetailImageInput").click()}
              >
                {selectedComponent?.imageUrl ? (
                  <div className={locationStyles.detailImageWrapper}>
                    <img
                      src={selectedComponent.imageUrl}
                      alt="Component"
                      className={locationStyles.detailPreviewImg}
                    />
                    <div className={locationStyles.imageEditOverlay}>
                      <Upload size={20} />
                      <span>Change Image</span>
                    </div>
                  </div>
                ) : (
                  <div className={locationStyles.detailImageFallback}>
                    <Layers size={48} color="#a3aed0" />
                    <span>Upload Image</span>
                  </div>
                )}
                <input
                  id="compDetailImageInput"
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
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Products</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search products"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setTempFilters({ ...appliedFilters });
                setShowFilters(!showFilters);
                setShowColManager(false);
              }}
            >
              <Filter size={14} /> Filter
            </button>
            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={`${commonStyles.filterPopup} ${listing.filterPopup}`}>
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
                      <label>Category</label>
                      <select
                        value={tempFilters.category}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, category: e.target.value })
                        }
                      >
                        <option value="">All Categories</option>
                        {Object.entries(categoriesMap).map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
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

          <PermissionGuard capabilities={["component.read", "component.export"]} match="ALL">
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled}
              title={selection.title}
              onClick={handleExport}
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                setShowColManager(!showColManager);
                setShowFilters(false);
              }}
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

          <PermissionGuard capability="component.create">
            <button
              className={commonStyles.primaryBtn}
              onClick={() => {
                setSelectedComponent(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={16} /> Add Product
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
        {isError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={listing.tableScroll}>
          <Table
            columns={[selection.column, ...dynamicColumns]}
            loading={isLoading}
            data={components}
          />
        </div>

        {showPagination && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={page}
              totalPages={totalPagesCount}
              totalItems={apiResponse?.total ?? 0}
              onPageChange={setPage}
              itemName="products"
            />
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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginBottom: "20px",
                background: "#fef2f2",
                padding: "16px",
                borderRadius: "10px",
                border: "1px solid #fecaca",
              }}
            >
              <div style={{ background: "#fee2e2", padding: "8px", borderRadius: "50%" }}>
                <AlertTriangle size={24} color="#ef4444" />
              </div>
              <div>
                <h3 style={{ color: "#b91c1c", fontSize: "16px", margin: 0, fontWeight: 600 }}>
                  Warning: Action Required
                </h3>
                <p style={{ color: "#991b1b", fontSize: "14px", margin: "4px 0 0 0" }}>
                  Deactivating this component will affect other dependent records. Please review the
                  impact below.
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
                      if (lowerKey.includes("count") || lowerKey.includes("pricing")) return null;

                      let hasContent = false;
                      if (Array.isArray(val)) {
                        hasContent =
                          val
                            .map((item) => resolveImpactName(item, key, servicesMap))
                            .filter(Boolean).length > 0;
                      } else if (typeof val === "object" && val !== null) {
                        const objEntries = Object.entries(val).filter(([subKey]) => {
                          const lk = subKey.toLowerCase();
                          return !lk.includes("count") && !lk.includes("pricing");
                        });
                        hasContent = objEntries.some(([subKey, subVal]) => {
                          if (Array.isArray(subVal))
                            return (
                              subVal
                                .map((item) => resolveImpactName(item, subKey, servicesMap))
                                .filter(Boolean).length > 0
                            );
                          return !!resolveImpactName(subVal, subKey, servicesMap);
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
                                val
                                  .map((item) => resolveImpactName(item, key, servicesMap))
                                  .filter(Boolean).length > 0 ? (
                                  <ul style={{ margin: 0, paddingLeft: "16px" }}>
                                    {[
                                      ...new Set(
                                        val
                                          .map((item) => resolveImpactName(item, key, servicesMap))
                                          .filter(Boolean),
                                      ),
                                    ].map((resolved, i) => (
                                      <li key={i} style={{ marginBottom: "4px" }}>
                                        {resolved}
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
                                  {Object.entries(val)
                                    .map(([subKey, subVal]) => {
                                      const lk = subKey.toLowerCase();
                                      if (lk.includes("count") || lk.includes("pricing"))
                                        return null;

                                      if (Array.isArray(subVal)) {
                                        const resolvedArr = [
                                          ...new Set(
                                            subVal
                                              .map((item) =>
                                                resolveImpactName(item, subKey, servicesMap),
                                              )
                                              .filter(Boolean),
                                          ),
                                        ];
                                        if (resolvedArr.length === 0) return null;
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
                                              style={{ margin: "4px 0 0 16px", paddingLeft: "0" }}
                                            >
                                              {resolvedArr.map((resolved, i) => (
                                                <li key={i} style={{ marginBottom: "4px" }}>
                                                  {resolved}
                                                </li>
                                              ))}
                                            </ul>
                                          </li>
                                        );
                                      } else {
                                        const resolved = resolveImpactName(
                                          subVal,
                                          subKey,
                                          servicesMap,
                                        );
                                        if (!resolved) return null;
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
                                            <span style={{ marginLeft: "8px" }}>{resolved}</span>
                                          </li>
                                        );
                                      }
                                    })
                                    .filter(Boolean)}
                                  {Object.keys(val).length === 0 && (
                                    <li
                                      style={{
                                        color: "#94a3b8",
                                        fontStyle: "italic",
                                        listStyle: "none",
                                      }}
                                    >
                                      None
                                    </li>
                                  )}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  {Object.keys(diagnosisData).filter(
                    (k) => k !== "success" && k !== "message" && k !== "status",
                  ).length === 0 && (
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

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "12px",
                paddingTop: "16px",
                borderTop: "1px solid #e2e8f0",
              }}
            >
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
                }}
                onMouseOver={(e) => (e.target.style.background = "#b91c1c")}
                onMouseOut={(e) => (e.target.style.background = "#dc2626")}
                onClick={() => {
                  statusMutation.mutate({
                    id: findId(componentToDeactivate),
                    payload: { isActive: false, confirmed: true },
                  });
                }}
                disabled={statusMutation.isPending}
              >
                {statusMutation.isPending ? (
                  <Loader2 size={16} className="gx-spin" />
                ) : (
                  "Deactivate"
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {isModalOpen && (
        <PermissionGuard capability={selectedComponent ? "component.update" : "component.create"}>
          <Modal
            compact={!selectedComponent}
            isOpen={isModalOpen}
            title={selectedComponent ? "Edit Component" : "Add New Component"}
            onClose={() => setIsModalOpen(false)}
          >
            <ComponentForm
              editData={selectedComponent}
              onClose={() => setIsModalOpen(false)}
              onSuccess={() => {
                setIsModalOpen(false);
                refetch();
              }}
            />
          </Modal>
        </PermissionGuard>
      )}
    </div>
  );
};

export default ManageComponent;
