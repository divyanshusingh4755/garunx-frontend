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
  Package,
  FileText,
  Layers,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  fetchProducts,
  removeProduct,
  removeProductVariant,
  updateProduct,
  addProductVariant,
  toggleProductStatus
} from "../../services/productServices";
import { fetchLocations, uploadLocationImage } from "../../services/locationServices";
import { exportToCSV } from "../../utils/exportUtils";
import Loader from "../../components/UI/Loader/Loader";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import ProductForm from "./ProductForm";
import styles from "./manageProduct.module.css";
import locationStyles from "../Location/locationList.module.css";
import usersStyles from "../Users/users.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  image: {
    header: "IMG",
    key: "image",
    render: (row) => {
      const img = row.imageUrl || row.image || row.thumbnailImage || row.productImage;
      return img ? (
        <img src={img} alt="" className={styles.productCircleImg} />
      ) : (
        <div className={styles.productFallbackIcon}>
          <Package size={18} />
        </div>
      );
    },
  },
  name: { header: "PRODUCT NAME", key: "name", sortable: true },
  categoryName: { header: "CATEGORY", key: "categoryName", sortable: true },
  variants: { header: "VARIANTS", key: "variants" },
  isRemovable: { header: "REMOVABLE", key: "isRemovable" },
  isActive: { header: "STATUS", key: "isActive" },
};

const ManageProduct = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [page, setPage] = useState(1);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("All");
  const [isAddingVariant, setIsAddingVariant] = useState(false);
  const [newVariantData, setNewVariantData] = useState({
    location: "",
    tier: "basic",
    price: "",
    description: "",
  });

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
      // Agar search empty hai ya change hua hai tabhi filter apply karein
      setAppliedFilters((prev) => ({
        ...prev,
        searchTerm: quickSearch,
      }));
      setPage(1);
      console.log("Searching for:", quickSearch); // Debugging ke liye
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
    "variants",
    "isRemovable",
    "isActive",
  ]);

  // --- 📡 FETCH LOCATIONS FOR VARIANTS ---
  const { data: locationsRes = [], isLoading: locLoading } = useQuery({
    queryKey: ["allLocations"],
    queryFn: fetchLocations,
  });
  const locationsList = Array.isArray(locationsRes)
    ? locationsRes
    : locationsRes?.data || [];

  // --- 1. Fetch Data ---
  const {
    data: apiResponse,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: [
      "products",
      appliedFilters.category,
      appliedFilters.searchTerm,
      activeStatus,
      page,
    ],
    // ManageProduct.jsx mein line no. 125 ke aaspass
    queryFn: () =>
      fetchProducts({
        categoryName: appliedFilters.category || undefined,
        searchTerm: appliedFilters.searchTerm || undefined,
        isActive: activeStatus === "Active" ? true : activeStatus === "Inactive" ? false : undefined,
        page,
      }),
    placeholderData: (previousData) => previousData,
    retry: 1, // Minimize retries to avoid long failed states
    refetchOnWindowFocus: false,
  });

  const products = useMemo(() => {
    // Robust extraction: handles Array, {data: []}, {products: []}
    let list = [];
    if (Array.isArray(apiResponse)) {
      list = apiResponse;
    } else if (Array.isArray(apiResponse?.data)) {
      list = apiResponse.data;
    } else if (Array.isArray(apiResponse?.products)) {
      list = apiResponse.products;
    } else if (Array.isArray(apiResponse?.data?.products)) {
      list = apiResponse.data.products;
    }

    // Local Filter Fallback (Ensures consistent display during tab switching)
    if (activeStatus === "Active") {
      return list.filter((p) => p.isActive !== false);
    }
    if (activeStatus === "Inactive") {
      return list.filter((p) => p.isActive === false);
    }
    return list;
  }, [apiResponse, activeStatus]);

  // --- Pagination Logic (Adjusted based on standard API response structure) ---
  const totalProductsCount = apiResponse?.total || products.length;
  const showPagination = totalProductsCount > 10;
  const totalPagesCount = apiResponse?.totalPages || apiResponse?.pagination?.pages || 1;

  // --- 2. Mutations ---
  const updateMutation = useMutation({
    mutationFn: (payload) => {
      const productId = selectedProduct?._id?.$oid || selectedProduct?._id;
      return updateProduct(productId, payload);
    },
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["products"]);
      const newDoc =
        updatedData?.products?.[0] || updatedData?.data || updatedData;
      setSelectedProduct(newDoc);
      setEditingField(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: removeProduct,
    onSuccess: () => {
      queryClient.invalidateQueries(["products"]);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, currentStatus }) => {
      // Handle MongoDB ID object if present
      const productId = typeof id === "object" ? (id?.$oid || id?._id || id) : id;
      return toggleProductStatus(productId, currentStatus);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["products"]);
    },
  });

  // --- 3. Handlers ---
  const handleExport = () => {
    if (!products.length) return toast.error("No data to export");
    exportToCSV(products, "Products_Report", visibleKeys);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineSave = (key) => {
    if (!selectedProduct) return;
    const {
      _id,
      createdAt: _c,
      updatedAt: _u,
      __v: _v,
      ...rest
    } = selectedProduct;
    const payload = {
      ...rest,
      [key]:
        key === "isRemovable"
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

  const handleVariantInlineUpdate = (idx, field, value) => {
    if (!selectedProduct) return;
    const updatedVariants = [...selectedProduct.variants];
    updatedVariants[idx][field] = field === "price" ? Number(value) : value;

    const {
      _id,
      createdAt: _c,
      updatedAt: _u,
      __v: _v,
      ...rest
    } = selectedProduct;
    updateMutation.mutate({ ...rest, variants: updatedVariants });
  };

  const handleRemoveVariant = async (variantId) => {
    if (!selectedProduct?._id) return;
    const productId = selectedProduct._id?.$oid || selectedProduct._id;

    if (!window.confirm("Are you sure you want to permanently delete this variant?")) {
      return;
    }

    try {
      await removeProductVariant(productId, variantId);
      queryClient.invalidateQueries(["products"]);
      const updatedVariants = selectedProduct.variants.filter(
        v => (v._id?.$oid || v._id) !== variantId
      );
      setSelectedProduct({ ...selectedProduct, variants: updatedVariants });
    } catch (err) {
      console.error("Variant deletion failed:", err);
    }
  };
  const handleCreateVariant = async () => {
    if (!newVariantData.location || !newVariantData.price) {
      return toast.error("Location and Price are required!");
    }
    const productId = selectedProduct._id?.$oid || selectedProduct._id;
    try {
      const res = await addProductVariant(productId, {
        ...newVariantData,
        price: Number(newVariantData.price),
      });
      queryClient.invalidateQueries(["products"]);

      // Update local state by adding the new variant
      const newVariant = res.data || res.variant || res;
      setSelectedProduct(prev => ({
        ...prev,
        variants: [...(prev.variants || []), newVariant]
      }));

      setIsAddingVariant(false);
      setNewVariantData({ location: "", tier: "basic", price: "", description: "" });
    } catch (err) {
      console.error("Variant creation failed:", err);
    }
  };

  // --- 4. Columns Definition ---
  const dynamicColumns = useMemo(() => {
    const cols = [];

    // Order maintained using MASTER_COLUMN_CONFIGS
    Object.keys(MASTER_COLUMN_CONFIGS).forEach((key) => {
      if (!visibleKeys.includes(key)) return;

      const config = { ...MASTER_COLUMN_CONFIGS[key] };

      if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => {
              setSelectedProduct(row);
              setView("detail");
            }}
          >
            {row.name}
          </span>
        );
      } else if (key === "isRemovable") {
        config.render = (row) => (
          <span
            className={row.isRemovable ? styles.statusYes : styles.statusNo}
          >
            {row.isRemovable ? "Yes" : "No"}
          </span>
        );
      } else if (key === "variants") {
        config.render = (row) => (
          <span>{row.variants?.length || 0} variants</span>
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
              setSelectedProduct(row);
              setView("detail");
            }}
          >
            <Pencil size={20} color="#4f46e5" />
          </button>
          <button
            className={usersStyles.deleteBtn}
            onClick={() => {
              if (window.confirm(`Are you sure you want to ${row.isActive !== false ? 'deactivate' : 'activate'} this product?`)) {
                statusMutation.mutate({ id: row._id, currentStatus: row.isActive !== false });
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
  }, [visibleKeys, deleteMutation, statusMutation, activeStatus]);

  // --- 5. Detail View Render ---
  if (view === "detail" && selectedProduct) {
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
            <h2 className={locationStyles.tableTitle}>Product Detail</h2>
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
                {
                  label: "Product Name",
                  key: "name",
                  value: selectedProduct?.name,
                },
                {
                  label: "Category",
                  key: "categoryName",
                  value: selectedProduct?.categoryName,
                },
                {
                  label: "Removable",
                  key: "isRemovable",
                  value: selectedProduct?.isRemovable ? "Yes" : "No",
                },
              ].map((field) => (
                <div key={field.key} className={locationStyles.detailRow}>
                  <div className={locationStyles.inlineRowWrapper}>
                    <label className={locationStyles.fieldLabel}>
                      {field.label}
                    </label>
                    <div className={locationStyles.fieldValueWrapper}>
                      {editingField === field.key ? (
                        <div className={locationStyles.editInputGroup}>
                          {field.key === "categoryName" ? (
                            <select
                              className={locationStyles.inlineSelect}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                            >
                              <option value="">Select Category</option>
                              <option value="ritual">Ritual</option>
                              <option value="catering">Bhoj</option>
                              <option value="logistic">Boat</option>
                              <option value="logistic">Barbar</option>
                              <option value="logistic">Samagiri Kit</option>
                            </select>
                          ) : field.key === "isRemovable" ? (
                            <select
                              className={locationStyles.inlineSelect}
                              style={{ minWidth: "auto" }}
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
                          <Pencil
                            size={14}
                            className={locationStyles.editIconSmall}
                            onClick={() => {
                              setEditingField(field.key);
                              setEditValue(
                                field.key === "isRemovable"
                                  ? String(selectedProduct[field.key])
                                  : selectedProduct[field.key],
                              );
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div
              className={locationStyles.detailsGridContainer}
              style={{
                padding: "0 25px",
                border: "none",
                background: "transparent",
                boxShadow: "none",
                marginTop: 0,
              }}
            >
              <div
                style={{
                  gridColumn: "1 / -1",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid rgba(0, 0, 0, 0.16)",
                  paddingBottom: "10px",
                  margin: "20px 0 10px 0",
                }}
              >
                <h3
                  className={locationStyles.fieldLabel}
                  style={{
                    margin: 0,
                    fontWeight: 700,
                    color: "#1b2559",
                  }}
                >
                  Variants & Location Pricing
                </h3>
                <button
                  className={styles.addVariantHeaderBtn}
                  onClick={() => setIsAddingVariant(!isAddingVariant)}
                >
                  <Plus size={16} /> {isAddingVariant ? "Cancel" : "Add Variant"}
                </button>
              </div>

              <div className={styles.variantsColumn}>
                {isAddingVariant && (
                  <div className={`${styles.variantCard} ${styles.newVariantCard}`} style={{ gridColumn: "1 / -1", border: "1.5px dashed #0f88ca", background: "#fcfdfe" }}>
                    <div className={styles.variantBadge}>Add New Variant</div>
                    <div className={styles.variantGrid}>
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Location</label>
                        <select
                          className={styles.variantSelect}
                          value={newVariantData.location}
                          onChange={(e) => setNewVariantData({ ...newVariantData, location: e.target.value })}
                        >
                          <option value="">Select Location</option>
                          {locationsList.map((loc, i) => {
                            const locName = typeof loc === "object" ? (loc.name || loc.cityName || loc.location) : loc;
                            return <option key={i} value={locName}>{locName}</option>;
                          })}
                        </select>
                      </div>
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Pricing Tier</label>
                        <select
                          className={styles.variantSelect}
                          value={newVariantData.tier}
                          onChange={(e) => setNewVariantData({ ...newVariantData, tier: e.target.value })}
                        >
                          <option value="basic">Basic</option>
                          <option value="medium">Medium</option>
                          <option value="advance">Advance</option>
                        </select>
                      </div>
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Price (₹)</label>
                        <input
                          type="number"
                          className={styles.variantInput}
                          placeholder="0"
                          value={newVariantData.price}
                          onChange={(e) => setNewVariantData({ ...newVariantData, price: e.target.value })}
                        />
                      </div>
                      <div className={styles.variantField} style={{ gridColumn: "span 3" }}>
                        <label className={styles.variantLabel}>Description</label>
                        <textarea
                          className={styles.variantInput}
                          placeholder="Variant specific description..."
                          value={newVariantData.description}
                          onChange={(e) => setNewVariantData({ ...newVariantData, description: e.target.value })}
                          rows={2}
                        />
                      </div>
                      <div className={styles.variantFormActions}>
                        <button className={styles.saveVariantBtn} onClick={handleCreateVariant}>
                          <Check size={16} /> Save Variant
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {selectedProduct?.variants?.map((v, idx) => (
                  <div key={idx} className={styles.variantCard}>
                    <div className={styles.variantBadge}>Variant #{idx + 1}</div>
                    <button
                      className={styles.variantDeleteBtn}
                      onClick={() => handleRemoveVariant(v._id?.$oid || v._id)}
                      title="Delete Variant"
                    >
                      <Trash2 size={16} />
                    </button>
                    <div className={styles.variantGrid}>

                      {/* Location Column */}
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Location</label>
                        <div className={styles.variantValueWrapper}>
                          {editingField === `variant-location-${idx}` ? (
                            <div className={styles.variantEditActions}>
                              <select
                                className={styles.variantSelect}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                autoFocus
                              >
                                <option value="">Select Location</option>
                                {locationsList.map((loc, i) => {
                                  const locName = typeof loc === "object" ? (loc.name || loc.cityName || loc.location) : loc;
                                  return <option key={i} value={locName}>{locName}</option>;
                                })}
                              </select>
                              <Check size={16} className={locationStyles.saveIcon} onClick={() => { handleVariantInlineUpdate(idx, "location", editValue); setEditingField(null); }} />
                              <X size={16} className={locationStyles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <>
                              <span className={styles.variantValue}>{v.location || "---"}</span>
                              <Pencil size={18} className={styles.variantEditIcon} onClick={() => { setEditingField(`variant-location-${idx}`); setEditValue(v.location || ""); }} />
                            </>
                          )}
                        </div>
                      </div>

                      {/* Tier Column */}
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Pricing Tier</label>
                        <div className={styles.variantValueWrapper}>
                          {editingField === `variant-tier-${idx}` ? (
                            <div className={styles.variantEditActions}>
                              <select
                                className={styles.variantSelect}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                autoFocus
                              >
                                <option value="">Select Tier</option>
                                <option value="basic">Basic</option>
                                <option value="medium">Medium</option>
                                <option value="advance">Advance</option>
                              </select>
                              <Check size={16} className={locationStyles.saveIcon} onClick={() => { handleVariantInlineUpdate(idx, "tier", editValue); setEditingField(null); }} />
                              <X size={16} className={locationStyles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <>
                              <span className={styles.variantValue} style={{ textTransform: 'capitalize' }}>{v.tier || "---"}</span>
                              <Pencil size={18} className={styles.variantEditIcon} onClick={() => { setEditingField(`variant-tier-${idx}`); setEditValue(v.tier || ""); }} />
                            </>
                          )}
                        </div>
                      </div>

                      {/* Price Column */}
                      <div className={styles.variantField}>
                        <label className={styles.variantLabel}>Price (₹)</label>
                        <div className={styles.variantValueWrapper}>
                          {editingField === `variant-price-${idx}` ? (
                            <div className={styles.variantEditActions}>
                              <input
                                type="number"
                                className={styles.variantInput}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                autoFocus
                              />
                              <Check size={16} className={locationStyles.saveIcon} onClick={() => { handleVariantInlineUpdate(idx, "price", editValue); setEditingField(null); }} />
                              <X size={16} className={locationStyles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <>
                              <span className={styles.variantValue}>₹{v.price !== undefined ? v.price : "---"}</span>
                              <Pencil size={18} className={styles.variantEditIcon} onClick={() => { setEditingField(`variant-price-${idx}`); setEditValue(v.price || 0); }} />
                            </>
                          )}
                        </div>
                      </div>

                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className={locationStyles.imageSectionBottom}
              style={{ padding: "0 25px" }}
            >
              <label className={locationStyles.fieldLabel}>
                Product Image
              </label>
              <div
                className={styles.detailImageContainer}
                onClick={() => document.getElementById("prodDetailImageInput").click()}
              >
                {selectedProduct?.imageUrl ? (
                  <div className={styles.detailImageWrapper}>
                    <img
                      src={selectedProduct.imageUrl}
                      alt="Product"
                      className={styles.detailPreviewImg}
                    />
                    <div className={styles.imageEditOverlay}>
                      <Upload size={20} />
                      <span>Change Image</span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.detailImageFallback}>
                    <Package size={48} color="#a3aed0" />
                    <span>Upload Image</span>
                  </div>
                )}
                <input id="prodDetailImageInput" type="file" hidden accept="image/*" onChange={handleImageUpdate} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- 6. List View Render ---
  return (
    <div className={usersStyles.pageContainer}>
      {(isLoading || (isFetching && products.length === 0)) && (
        <Loader fullPage={true} text="Loading Products..." />
      )}

      <div className={usersStyles.header}>
        <h1 className={usersStyles.title}>Product</h1>
        <div className={usersStyles.actions}>
          <div className={usersStyles.searchWrapper}>
            <input
              type="text"
              placeholder="Quick Search..."
              className={usersStyles.searchInput}
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
            />
          </div>

          <div className={usersStyles.columnManagerContainer}>
            <button
              className={usersStyles.secondaryBtn}
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter size={12} /> Filter
              {(appliedFilters.category || appliedFilters.searchTerm) && (
                <div className={usersStyles.activeFilterDot} />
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
                <div className={usersStyles.filterPopup}>
                  <div className={usersStyles.popupHeader}>
                    <span>Filter Products</span>
                    <X
                      size={14}
                      className={usersStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={usersStyles.popupBody}>
                    <div className={usersStyles.inputBox}>
                      <label>Category</label>
                      <input
                        placeholder="Enter category"
                        value={tempFilters.category}
                        onChange={(e) =>
                          setTempFilters({
                            ...tempFilters,
                            category: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className={usersStyles.popupFooter}>
                    <button
                      className={usersStyles.resetBtn}
                      onClick={handleResetFilters}
                    >
                      Reset
                    </button>
                    <button
                      className={usersStyles.applyBtn}
                      onClick={handleApplyFilters}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <button className={usersStyles.secondaryBtn} onClick={handleExport}>
            <Download size={12} /> Export
          </button>

          <div className={usersStyles.columnManagerContainer}>
            <button
              className={usersStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={12} /> Settings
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
                <div className={usersStyles.colDropdown}>
                  <div className={usersStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={usersStyles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={usersStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={usersStyles.colOption}>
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
            className={usersStyles.secondaryBtn}
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={14} /> Add Product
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
          <Table columns={dynamicColumns} data={products} />
        </div>

        {showPagination && !isLoading && !isFetching && (
          <div className={usersStyles.footer}>
            <span className={usersStyles.entryText}>
              Showing <b>{products.length}</b> products
            </span>
            <div className={usersStyles.pagination}>
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={20} />
              </button>
              <span className={usersStyles.pageInfo}>
                Page <b>{page}</b> of <b>{totalPagesCount}</b>
              </span>
              <button
                disabled={page >= totalPagesCount}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Product"
      >
        <ProductForm
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => queryClient.invalidateQueries(["products"])}
        />
      </Modal>
    </div>
  );
};

export default ManageProduct;
