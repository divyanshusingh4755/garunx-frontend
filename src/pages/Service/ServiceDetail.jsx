import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Pencil,
  Check,
  X,
  Loader2,
  MapPin,
  Layers,
  Image as ImageIcon,
  ChevronRight,
  Plus,
  Package,
  Search,
  Eye,
  CheckCircle2,
  Info,
  Settings2,
  Upload
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchServiceDetail,
  updateService,
  fetchServices,
  updateSubservice,
  createSubservice,
  addSubserviceProducts,
  removeSubserviceProduct,
  updateSubserviceVariant,
  toggleServiceStatus
} from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchProducts, fetchSingleProduct, fetchProductsByLocation, fetchProductDetailsByLocation } from "../../services/productServices";
import { uploadLocationImage } from "../../services/locationServices";
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
import RichTextEditor from "../../components/UI/RichTextEditor";
import styles from "./serviceDetail.module.css";

const ServiceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const findId = (obj) => {
    if (!obj) return null;
    if (typeof obj === "string") return obj;
    if (obj.data) return findId(obj.data);
    if (obj.result) return findId(obj.result);
    // Check for nested $oid or variantId property
    const idValue = obj.variantId || obj._id || obj.id || obj;
    if (idValue && typeof idValue === "object") {
      if (idValue.$oid) return idValue.$oid;
      return null;
    }
    if (idValue && typeof idValue === "string") return idValue;
    return null;
  };

  const routerLocation = useLocation();
  const [activeTab, setActiveTab] = useState("Details");
  const [selectedLocation, setSelectedLocation] = useState(routerLocation.state?.initialLocation || "");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [expandedMappingId, setExpandedMappingId] = useState(null);
  const [activeSubForMapping, setActiveSubForMapping] = useState(null);
  // Mapping State: Stores { [subserviceId]: [{ variantId, isRemovable, isEditable }] }
  const [tempMappings, setTempMappings] = useState({});
  const [productSearch, setProductSearch] = useState("");

  // Variant Selection State
  const [variantProduct, setVariantProduct] = useState(null);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [isLoadingVariants, setIsLoadingVariants] = useState(false);
  const [isAddingSubservice, setIsAddingSubservice] = useState(false);
  const [newSubData, setNewSubData] = useState({ name: "", slug: "", description: "" });
  const [newSubSelectedVariants, setNewSubSelectedVariants] = useState([]); // IDs of variants selected for the new sub

  // --- 📡 FETCH DATA ---
  const { data: allServices = [] } = useQuery({
    queryKey: ["services"],
    queryFn: () => fetchServices({}),
    enabled: !selectedLocation
  });

  const { data: service, isLoading, isError } = useQuery({
    queryKey: ["serviceDetail", id, selectedLocation],
    queryFn: () => fetchServiceDetail(id, selectedLocation),
  });

  useEffect(() => {
    if (!selectedLocation && allServices.length > 0) {
      const found = allServices.find(s => findId(s) === id);
      if (found && found.locations?.length > 0) {
        setSelectedLocation(found.locations[0]);
      }
    }
  }, [allServices, selectedLocation, id]);

  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForEdit"],
    queryFn: () => fetchCategories({ type: "service", isActive: true })
  });
  const categoriesList = useMemo(() => {
    const raw = categoriesRes?.categories || categoriesRes?.data || categoriesRes;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [categoriesRes]);

  const { data: allProductsRes = [] } = useQuery({
    queryKey: ["allProductsForServiceDetail", id, selectedLocation],
    queryFn: () => {
      if (selectedLocation) {
        const normalized = String(selectedLocation).toLowerCase();
        console.log("[FETCHING PRODUCTS BY LOCATION]", normalized);
        return fetchProductsByLocation(normalized);
      }
      return fetchProducts({ limit: 1000, serviceId: id });
    },
    enabled: !!id
  });
  const allProducts = useMemo(() => {
    return Array.isArray(allProductsRes) ? allProductsRes : (allProductsRes?.products || allProductsRes?.data || []);
  }, [allProductsRes]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter(p => !productSearch || p.name?.toLowerCase().includes(productSearch.toLowerCase()));
  }, [allProducts, productSearch]);

  // --- 🚀 MUTATIONS ---
  const updateMutation = useMutation({
    mutationFn: (payload) => updateService(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setEditingField(null);
    },
    onError: (err) => console.error(err.response?.data?.message || "Update Failed")
  });

  const subUpdateMutation = useMutation({
    mutationFn: ({ subId, payload }) => updateSubservice(id, subId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["serviceDetail", id]);
      setEditingField(null);
    },
    onError: (err) => console.error(err.response?.data?.message || "Subservice Update Failed")
  });

  // Sync temp mappings
  useEffect(() => {
    if (service) {
      const subs = service.subServices || service.subservices || [];
      const newTemp = {};
      subs.forEach(s => {
        const sid = findId(s);
        const variants = (s.variants || s.variantIds || s.products || s.productIds || []);
        newTemp[sid] = variants.map(item => {
          const vid = findId(item);
          return {
            variantId: vid,
            isRemovable: item.isRemovable ?? item.isOptional ?? false,
            isEditable: item.isEditable ?? true,
            quantity: item.quantity ?? 1,
            displayOrder: item.displayOrder ?? 1
          };
        }).filter(v => v.variantId); // Filter out any that failed to find an ID
      });
      setTempMappings(newTemp);
    }
  }, [service]);

  // --- 🛠️ HANDLERS ---
  const handleUpdate = (key) => {
    if (!editValue && (key === "name" || key === "category")) return toast.error("Required field");
    updateMutation.mutate({ [key]: editValue });
  };

  const handleSubUpdate = (sub, field, newValue) => {
    const subId = findId(sub);
    const payload = { ...sub, [field]: newValue };
    if (field === "name") {
      payload.slug = newValue.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }
    subUpdateMutation.mutate({ subId, payload });
  };

  const handleCreateSubservice = async () => {
    if (!newSubData.name) return toast.error("Please enter subservice name");

    try {
      const res = await createSubservice(id, newSubData);
      console.log("[DEBUG] Create Subservice RAW Response:", res);
      const subRes = res.data?.data || res.data || res;

      let newSubId = null;
      if (subRes.subServices && Array.isArray(subRes.subServices)) {
        const lastSub = subRes.subServices[subRes.subServices.length - 1];
        newSubId = findId(lastSub);
      } else {
        newSubId = findId(subRes);
      }
      console.log("[DEBUG] Resolved New Subservice ID for mapping:", newSubId);

      if (newSubId && newSubSelectedVariants.length > 0) {
        // Deduplicate new sub variants by ID
        const seenIds = new Set();
        const uniqueVariants = [];
        newSubSelectedVariants.forEach(v => {
          const vid = findId(v.variantId);
          if (vid && !seenIds.has(vid)) {
            uniqueVariants.push({ ...v, variantId: vid });
            seenIds.add(vid);
          }
        });

        if (uniqueVariants.length > 0) {
          console.log("[MAPPING PAYLOAD - NEW SUB]", uniqueVariants);
          await addSubserviceProducts(id, newSubId, uniqueVariants);
        }
      }

      setIsAddingSubservice(false);
      setNewSubData({ name: "", slug: "", description: "" });
      setNewSubSelectedVariants([]);
      queryClient.invalidateQueries(["serviceDetail", id]);
    } catch (err) {
      console.error("Failed to create subservice:", err);
    }
  };

  const handleToggleVariant = (variantId) => {
    const vid = findId(variantId);
    if (!vid) return;

    setNewSubSelectedVariants(prev => {
      const exists = prev.find(v => findId(v.variantId) === vid);
      if (exists) {
        return prev.filter(v => findId(v.variantId) !== vid);
      } else {
        const displayOrder = prev.length + 1;
        return [...prev, { variantId: vid, isRemovable: false, isEditable: true, quantity: 1, displayOrder }];
      }
    });
  };

  const handleSelectVariant = (variantId) => {
    const vid = findId(variantId);
    if (!vid) return;

    if (activeSubForMapping === null) {
      // Toggle for New Subservice Creation
      handleToggleVariant(vid);
    } else {
      // Toggle for Existing Subservice Mapping
      setTempMappings(prev => {
        const sid = String(activeSubForMapping);
        const current = prev[sid] || [];
        const exists = current.find(v => findId(v.variantId) === vid);

        if (exists) {
          return { ...prev, [sid]: current.filter(v => findId(v.variantId) !== vid) };
        } else {
          const displayOrder = current.length + 1;
          return { ...prev, [sid]: [...current, { variantId: vid, isRemovable: false, isEditable: true, quantity: 1, displayOrder }] };
        }
      });
    }
  };

  const handleUpdateVariantMetadata = (variantId, field, value) => {
    const vid = findId(variantId);
    if (!vid) return;

    if (activeSubForMapping === null) {
      setNewSubSelectedVariants(prev =>
        prev.map(v => findId(v.variantId) === vid ? { ...v, [field]: value } : v)
      );
    } else {
      setTempMappings(prev => {
        const sid = String(activeSubForMapping);
        const current = prev[sid] || [];
        return {
          ...prev,
          [sid]: current.map(v => findId(v.variantId) === vid ? { ...v, [field]: value } : v)
        };
      });
    }
  };

  const handleSaveProducts = async (subId) => {
    const rawVariants = (tempMappings[subId] || []).filter(v => v.variantId);
    
    // 1. Identify the current subservice from the loaded service data to find existing mappings
    const currentSub = (service.subServices || service.subservices || []).find(s => findId(s) === subId);
    const existingVariantIds = (currentSub?.variants || currentSub?.productIds || []).map(item => findId(item));
    
    // 2. Identify Newly Added vs. Removed
    // Deduplicate current selection first
    const seenIds = new Set();
    const uniqueSelection = [];
    rawVariants.forEach(v => {
      const vid = findId(v.variantId);
      if (vid && !seenIds.has(vid)) {
        uniqueSelection.push({ ...v, variantId: vid });
        seenIds.add(vid);
      }
    });

    const newlyAdded = uniqueSelection.filter(v => !existingVariantIds.includes(v.variantId));
    const removedIds = existingVariantIds.filter(oid => !uniqueSelection.some(v => v.variantId === oid));

    // Identify which EXISTING variants have metadata changes
    const modifiedExisting = uniqueSelection.filter(v => {
      const existing = (currentSub?.variants || currentSub?.productIds || []).find(e => findId(e) === v.variantId);
      if (!existing) return false; // It's new, not an existing one
      return (
        v.isRemovable !== (existing.isRemovable ?? existing.isOptional ?? false) ||
        v.isEditable !== (existing.isEditable ?? true) ||
        v.quantity !== (existing.quantity ?? 1)
      );
    });

    if (newlyAdded.length === 0 && removedIds.length === 0 && modifiedExisting.length === 0) {
      setExpandedMappingId(null);
      return toast.success("No changes detected.");
    }

    let tid;
    try {
      tid = toast.loading("Updating mappings...");

      // A. Call ADD (POST) only for TRULY newly added variants
      if (newlyAdded.length > 0) {
        console.log("[MAPPING] Adding new items:", newlyAdded);
        await addSubserviceProducts(id, subId, newlyAdded, false);
      }

      // B. Call UPDATE (PATCH) for each modified existing variant
      if (modifiedExisting.length > 0) {
        console.log("[MAPPING] Updating existing items:", modifiedExisting);
        for (const v of modifiedExisting) {
          const metadata = {
            isOptional: v.isRemovable,
            isEditable: v.isEditable,
            quantity: v.quantity,
            isActive: true
          };
          await updateSubserviceVariant(id, subId, v.variantId, metadata, false);
        }
      }

      // C. Call REMOVE (DELETE) for each removed variant
      if (removedIds.length > 0) {
        console.log("[MAPPING] Removing variants:", removedIds);
        for (const vid of removedIds) {
          await removeSubserviceProduct(id, subId, vid, false);
        }
      }

      toast.success("Mappings updated successfully!", { id: tid });
      queryClient.invalidateQueries(["serviceDetail", id]);
      setExpandedMappingId(null);
      setActiveSubForMapping(null);
      setProductSearch("");
    } catch (err) {
      console.error("Mapping sync failed:", err);
      const errorMsg = err.response?.data?.message || err.message || "Failed to sync some mappings.";
      toast.error(`${errorMsg} Please refresh and try again.`, { id: tid });
    }
  };

  const handleProductClick = async (product, subId) => {
    if (!selectedLocation) return toast.error("Select location first");
    setIsLoadingVariants(true);
    try {
      const productId = findId(product);
      const data = await fetchProductDetailsByLocation(productId, selectedLocation);
      const prodData = data?.data || data;
      console.log("[BACKEND PRODUCT DETAILS]", prodData);

      if (prodData) {
        setVariantProduct(prodData);
        setActiveSubForMapping(subId);
        setIsVariantModalOpen(true);
      } else {
        toast.error(`No data found for product`);
      }
    } catch (err) {
      console.error("Error loading variants:", err);
      toast.error("Failed to load variants for this location");
    } finally {
      setIsLoadingVariants(false);
    }
  };

  const handleMainImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        updateMutation.mutate({ [type]: url });
      }
    } catch (err) {
      console.error("Upload failed:", err);
    }
  };


  if (isLoading || (!service && selectedLocation)) return <Loader fullPage={true} text="Loading Detail..." />;
  if (isError || !service) return <div className={styles.container}><h3>Service not found.</h3></div>;

  const serviceData = service?.data || service || {};
  const subServices = serviceData.subServices || serviceData.subservices || [];

  return (
    <div className={styles.container}>
      <div className={styles.headerActions}>
        <button onClick={() => navigate("/services")} className={styles.backBtn}><ArrowLeft size={18} /> Back</button>
      </div>

      <div className={styles.tableCard}>
        <h2 className={styles.tableTitle}>{serviceData.name} Details</h2>
        <div className={styles.tabNav}>
          <span className={activeTab === "Details" ? styles.activeTab : ""} onClick={() => setActiveTab("Details")}>Details</span>
          <span className={activeTab === "Subservices" ? styles.activeTab : ""} onClick={() => setActiveTab("Subservices")}>Sub-services</span>
        </div>

        <div className={styles.detailsContentWrapper}>
          {activeTab === "Details" ? (
            <div className={styles.detailsMainGrid}>
              <div className={styles.topInfoRow}>
                {[
                  { label: "Service Name", key: "name", value: serviceData.name, canEdit: true },
                  { label: "Service Category", key: "category", value: serviceData.category, type: "select", canEdit: true },
                ].map((field) => (
                  <div key={field.key} className={styles.detailRow}>
                    <label className={styles.fieldLabel}>{field.label}</label>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        {field.type === "select" ? (
                          <select className={styles.inlineSelect} value={editValue} onChange={(e) => setEditValue(e.target.value)} autoFocus>
                            <option value="">Select Category</option>
                            {categoriesList.map(cat => (
                              <option key={cat._id} value={cat.name || cat.label}>{cat.name || cat.label}</option>
                            ))}
                          </select>
                        ) : (
                          <input className={styles.inlineInput} value={editValue} onChange={(e) => setEditValue(e.target.value)} autoFocus />
                        )}
                        <Check size={16} className={styles.saveIcon} onClick={() => handleUpdate(field.key)} />
                        <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                      </div>
                    ) : (
                      <div className={styles.valueWithIcon}>
                        <div className={styles.descriptionValue}>{field.value || "N/A"}</div>
                        {field.canEdit !== false && (
                          <button className={styles.editBtnGhost} onClick={() => { setEditingField(field.key); setEditValue(field.value || ""); }}>
                            <Pencil size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className={styles.descSection}>
                {[
                  { label: "Short Description", key: "shortDescription", value: serviceData.shortDescription, type: "textarea" },
                  { label: "Full Description", key: "fullDescription", value: serviceData.fullDescription, type: "html" },
                ].map((field) => (
                  <div key={field.key} className={styles.detailRow}>
                    <label className={styles.fieldLabel}>{field.label}</label>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        {field.type === "html" ? (
                          <RichTextEditor
                            value={editValue}
                            onChange={(html) => setEditValue(html)}
                            placeholder={`Enter ${field.label}...`}
                          />
                        ) : (
                          <textarea className={styles.inlineInput} value={editValue} onChange={(e) => setEditValue(e.target.value)} autoFocus rows={5} />
                        )}
                        <Check size={16} className={styles.saveIcon} onClick={() => handleUpdate(field.key)} />
                        <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                      </div>
                    ) : (
                      <div className={styles.valueWithIcon}>
                        {field.type === "html" ? (
                          <div className={styles.descriptionValue} dangerouslySetInnerHTML={{ __html: field.value || "N/A" }} />
                        ) : (
                          <div className={styles.descriptionValue}>{field.value || "N/A"}</div>
                        )}
                        <button className={styles.editBtnGhost} onClick={() => { setEditingField(field.key); setEditValue(field.value || ""); }}>
                          <Pencil size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className={styles.mediaGallerySection}>
                <div className={styles.mediaItem}>
                  <label>Thumbnail Image</label>
                  <div className={styles.imageEditContainer} onClick={() => document.getElementById("mainThumbInput").click()}>
                    <div className={styles.mediaFrame}>
                      <img src={serviceData.thumbnailImage || "/placeholder.png"} alt="Thumbnail" />
                      <div className={styles.imageOverlayAction}>
                        <Upload size={20} />
                        <span>Change Thumbnail</span>
                      </div>
                    </div>
                    <input id="mainThumbInput" type="file" hidden accept="image/*" onChange={(e) => handleMainImageUpload(e, "thumbnailImage")} />
                  </div>
                </div>
                <div className={styles.mediaItem}>
                  <label>Banner Image</label>
                  <div className={styles.imageEditContainer} onClick={() => document.getElementById("mainBannerInput").click()}>
                    <div className={styles.mediaFrame}>
                      <img src={serviceData.bannerImage || "/placeholder.png"} alt="Banner" />
                      <div className={styles.imageOverlayAction}>
                        <Upload size={20} />
                        <span>Change Banner</span>
                      </div>
                    </div>
                    <input id="mainBannerInput" type="file" hidden accept="image/*" onChange={(e) => handleMainImageUpload(e, "bannerImage")} />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.subservicesContainer}>
              <div className={styles.subSectionHeader}>
                <h3 className={styles.subSectionTitle}>Sub-services & Products</h3>
                <button
                  className={styles.addNewServiceBtn}
                  onClick={() => setIsAddingSubservice(true)}
                >
                  <Plus size={16} /> Add New Subservice
                </button>
              </div>
              <div className={styles.subservicesStack}>
                {isAddingSubservice && (
                  <div className={styles.inlineCreationForm}>
                    <div className={styles.creationHeader}>
                      <Plus size={18} />
                      <h4>Create New Subservice</h4>
                    </div>

                    <div className="gx-input-grid">
                      <div className="gx-input-group">
                        <label className="gx-label">NAME</label>
                        <input
                          type="text"
                          className="gx-input"
                          placeholder="e.g. Standard Ritual"
                          value={newSubData.name}
                          onChange={(e) => {
                            const name = e.target.value;
                            const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                            setNewSubData({ ...newSubData, name, slug });
                          }}
                        />
                      </div>
                    </div>

                    <div className="gx-input-group">
                      <label className="gx-label">DESCRIPTION</label>
                      <RichTextEditor
                        value={newSubData.description}
                        onChange={(html) => setNewSubData({ ...newSubData, description: html })}
                        placeholder="Detailed subservice description..."
                      />
                    </div>

                    <div className={styles.pickerTitle}>
                      <Package size={16} />
                      <span>Select Products & Variants ({newSubSelectedVariants.length} picked)</span>
                    </div>

                    <div className={styles.inlineSearch}>
                      <Search size={14} />
                      <input placeholder="Search products..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
                    </div>

                    <div className={styles.miniProductGrid}>
                      {filteredProducts.map(p => {
                        const isAnyPicked = (p.variants || []).some(v =>
                          newSubSelectedVariants.some(m => findId(m.variantId) === findId(v))
                        );
                        return (
                          <div key={p._id} className={`${styles.miniProdCard} ${isAnyPicked ? styles.picked : ""}`} onClick={() => handleProductClick(p, null)}>
                            <div className={styles.miniProdHeaderSimple}>
                              <span className={styles.pName}>{p.name}</span>
                              {isLoadingVariants && findId(variantProduct) === findId(p) && (
                                <div className={styles.cardLoader}><Loader2 size={14} className="gx-spin" /></div>
                              )}
                              <div className={`${styles.selectionIconSimple} ${isAnyPicked ? styles.isPicked : ""}`}>
                                {isAnyPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                              </div>
                            </div>
                            <span className={styles.mCat}>{p.categoryName || "Product"}</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className={styles.formActions}>
                      <button className="gx-btn-neutral" onClick={() => setIsAddingSubservice(false)}>Cancel</button>
                      <button className="gx-btn-primary" onClick={handleCreateSubservice}>Save Subservice</button>
                    </div>
                  </div>
                )}
                {subServices.map((ss) => {
                  const subId = findId(ss);
                  const isMappingExpanded = expandedMappingId === subId;
                  return (
                    <div key={subId} className={styles.subserviceCard}>
                      <div className={styles.subDetailRowsList}>
                        {/* Row 1: Subservice Image (Optional) */}
                        {(ss.image || ss.thumbnailImage) && (
                          <div className={styles.detailRow}>
                            <label className={styles.fieldLabel}>Thumbnail Image</label>
                            <div className={styles.mediaFrameMini} onClick={() => handleEditSubImage(ss)}>
                              <img src={ss.image || ss.thumbnailImage} alt={ss.name} />
                              <div className={styles.imageOverlayActionMini}>
                                <Pencil size={14} />
                                <span>Change</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Row 2: Subservice Name */}
                        <div className={styles.detailRow}>
                          <label className={styles.fieldLabel}>Subservice Name</label>
                          {editingField === `subName_${subId}` ? (
                            <div className={styles.editInputGroup}>
                              <input
                                className={styles.inlineInput}
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                autoFocus
                              />
                              <Check size={16} className={styles.saveIcon} onClick={() => { handleSubUpdate(ss, "name", editValue); setEditingField(null); }} />
                              <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <div className={styles.valueWithIcon}>
                              <div className={styles.descriptionValue} style={{ fontWeight: '700' }}>{ss.name}</div>
                              <button className={styles.editBtnGhost} onClick={() => { setEditingField(`subName_${subId}`); setEditValue(ss.name); }}>
                                <Pencil size={14} />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Row 3: Subservice Description */}
                        <div className={styles.detailRow}>
                          <label className={styles.fieldLabel}>Description</label>
                          {editingField === `subDesc_${subId}` ? (
                            <div className={styles.editInputGroup} style={{ flexWrap: 'wrap' }}>
                              <RichTextEditor
                                value={editValue}
                                onChange={(html) => setEditValue(html)}
                                placeholder="Enter subservice description..."
                              />
                              <div style={{ display: 'flex', gap: '10px', marginTop: '10px', width: '100%', justifyContent: 'flex-end' }}>
                                <Check size={16} className={styles.saveIcon} onClick={() => { handleSubUpdate(ss, "description", editValue); setEditingField(null); }} />
                                <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                              </div>
                            </div>
                          ) : (
                            <div className={styles.valueWithIcon}>
                              <div className={styles.descriptionValue} dangerouslySetInnerHTML={{ __html: ss.description || ss.shortDescription || "No description provided." }} />
                              <button className={styles.editBtnGhost} onClick={() => { setEditingField(`subDesc_${subId}`); setEditValue(ss.description || ss.shortDescription || ""); }}>
                                <Pencil size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {!isMappingExpanded && (
                        <div className={styles.mappedProductsWrapper}>
                          <div className={styles.mappedProductsHeader}>
                            <div className={styles.mappedHeaderTitle}>
                              <Package size={14} />
                              <span>Mapped Products</span>
                            </div>
                            <button
                              className={isMappingExpanded ? styles.mapBtnInlineActive : styles.mapBtnInline}
                              onClick={() => setExpandedMappingId(isMappingExpanded ? null : subId)}
                            >
                              {isMappingExpanded ? <X size={14} /> : <Pencil size={14} />}
                              {isMappingExpanded ? "Close" : "Manage Products"}
                            </button>
                          </div>
                          <div className={styles.mappedProductsGrid}>
                            {(ss.products || []).map(prod => (
                              <div key={prod._id} className={styles.productStackCard}>
                                <div className={styles.productMiniCardMain}>
                                  <div className={styles.pInfo}>
                                    <span className={styles.pName} style={{ fontSize: '15px' }}>{prod.name}</span>
                                    <span className={styles.mCat}>{prod.categoryName || "Product"}</span>
                                  </div>
                                </div>
                                <div className={styles.miniVariantList}>
                                  {(prod.variants || []).map((v, i) => (
                                    <div key={v._id || i} className={styles.miniVariantItem}>
                                      <div className={styles.vLocInfo}>
                                        <MapPin size={10} />
                                        <span>{v.location}</span>
                                        <span className={styles.vTierBadge}>{v.tier}</span>
                                      </div>
                                      <span className={styles.vVal}>₹{v.price}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                            {(!ss.products || ss.products.length === 0) && (
                              <div className={styles.noneText}>No items mapped yet.</div>
                            )}
                          </div>
                        </div>
                      )}

                      {isMappingExpanded && (
                        <div className={styles.mappingGridExpanded}>
                          <div className={styles.mappingHeader}>
                            <Search size={16} />
                            <input placeholder="Search products..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
                          </div>
                          <div className={styles.miniProductGrid}>
                            {filteredProducts.map(p => {
                              // Check if ANY variant of this product is picked
                              const currentMapped = tempMappings[subId] || [];
                              const isAnyPicked = (p.variants || []).some(v =>
                                currentMapped.some(m => findId(m.variantId) === findId(v))
                              );

                              return (
                                <div key={p._id} className={`${styles.miniProdCard} ${isAnyPicked ? styles.picked : ""}`} onClick={() => handleProductClick(p, subId)}>
                                  <div className={styles.miniProdHeaderSimple}>
                                    <span className={styles.pName}>{p.name}</span>
                                    {isLoadingVariants && findId(variantProduct) === findId(p) && (
                                      <div className={styles.cardLoader}><Loader2 size={14} className="gx-spin" /></div>
                                    )}
                                    <div className={`${styles.selectionIconSimple} ${isAnyPicked ? styles.isPicked : ""}`}>
                                      {isAnyPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                                    </div>
                                  </div>
                                  <span className={styles.mCat}>{p.categoryName || "Product"}</span>
                                </div>
                              );
                            })}
                          </div>
                          <div className={styles.mappingActions}>
                            <button className="gx-btn-primary" onClick={() => handleSaveProducts(subId)}>Save Mappings</button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {isVariantModalOpen && variantProduct && (
        <Modal isOpen={true} onClose={() => setIsVariantModalOpen(false)} title="Select Variant">
          <div className={styles.variantSelectionBody}>
            <div className={styles.variantProductInfo}>
              <div className={styles.variantTextInfo}>
                <h3>{variantProduct.name}</h3>
                <p className={styles.variantCat}>{variantProduct.categoryName || variantProduct.category}</p>
              </div>
            </div>
            <div className={styles.variantGrid}>
              {(() => {
                const currentMapped = activeSubForMapping !== null
                  ? (tempMappings[activeSubForMapping] || [])
                  : newSubSelectedVariants;
                const productVariantIds = (variantProduct.variants || []).map(v => findId(v));
                const isAnyVariantOfThisProductSelected = currentMapped.some(m => productVariantIds.includes(findId(m.variantId)));

                return (variantProduct.variants || []).map((v, i) => {
                  const vid = findId(v);
                  const variantEntry = currentMapped.find(m => findId(m.variantId) === vid);
                  const isSelected = !!variantEntry;

                  return (
                    <div key={vid || i} className={`${styles.variantCardPremium} ${isSelected ? styles.vSelected : ""} ${styles.vLocationMatch}`}>
                      <div className={styles.vCardMainClick} onClick={() => handleSelectVariant(v)}>
                        <div className={styles.vLocGroup}>
                          <MapPin size={12} />
                          <span className={styles.vLocation}>{v.location}</span>
                          {isSelected && <CheckCircle2 size={16} color="#14b8a6" />}
                        </div>
                        <div className={styles.vTierName}>{v.tier || "Standard"}</div>
                        <div className={styles.vPrice}>₹{v.price}</div>
                      </div>

                      {isSelected && (
                        <div className={styles.mappingMetadata}>
                          <div className={styles.metaCheckGroup}>
                            <label className={styles.metaCheck}>
                              <span>Removable</span>
                              <div className={styles.switch}>
                                <input
                                  type="checkbox"
                                  checked={variantEntry.isRemovable}
                                  onChange={(e) => handleUpdateVariantMetadata(v, "isRemovable", e.target.checked)}
                                />
                                <span className={styles.slider}></span>
                              </div>
                            </label>
                            <label className={styles.metaCheck}>
                              <span>Editable</span>
                              <div className={styles.switch}>
                                <input
                                  type="checkbox"
                                  checked={variantEntry.isEditable}
                                  onChange={(e) => handleUpdateVariantMetadata(v, "isEditable", e.target.checked)}
                                />
                                <span className={styles.slider}></span>
                              </div>
                            </label>
                          </div>
                          <div className={styles.metaRow}>
                            <label className={styles.metaLabel}>Quantity:</label>
                            <input
                              type="number"
                              className={styles.miniQuantityInput}
                              value={variantEntry.quantity}
                              min={1}
                              onChange={(e) => handleUpdateVariantMetadata(v, "quantity", parseInt(e.target.value) || 1)}
                            />
                          </div>
                        </div>
                      )}

                      <button
                        className={isSelected ? styles.vRemoveBtn : styles.vSelectBtn}
                        onClick={() => handleSelectVariant(v)}
                        disabled={!isSelected && isAnyVariantOfThisProductSelected}
                        style={(!isSelected && isAnyVariantOfThisProductSelected) ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                      >
                        {isSelected ? "Remove" : isAnyVariantOfThisProductSelected ? "Locked" : "Select Variant"}
                      </button>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ServiceDetail;
