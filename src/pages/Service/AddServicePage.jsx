import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
  MapPin,
  Layers,
  Package,
  CheckCircle2,
  Loader2,
  X,
  Search,
  Eye,
  Image as ImageIcon,
  Info
} from "lucide-react";
import { toast } from "react-hot-toast";

// Services
import { createService, createSubservice, addSubserviceProducts } from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchLocations } from "../../services/locationServices";
import { fetchProducts, fetchSingleProduct, fetchProductDetailsByLocation } from "../../services/productServices";
import { uploadLocationImage } from "../../services/locationServices";
import { uploadMultipleImages } from "../../services/authServices";
import RichTextEditor from "../../components/UI/RichTextEditor";

import styles from "./addServicePage.module.css";

const STEPS = [
  { id: 1, name: "Service Details", icon: <MapPin size={18} /> },
  { id: 2, name: "Subservices & Products", icon: <Layers size={18} /> }
];

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (obj.data) return findId(obj.data);
  if (obj.result) return findId(obj.result);
  const idValue = obj.variantId || obj._id || obj.id || obj;
  if (idValue && typeof idValue === "object") {
    if (idValue.$oid) return idValue.$oid;
    return null;
  }
  if (idValue && typeof idValue === "string") return idValue;
  return null;
};

const AddServicePage = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Step 1 State: Service Details ---
  const [serviceId, setServiceId] = useState(null);
  const [serviceData, setServiceData] = useState({
    name: "",
    locations: [],
    shortDescription: "",
    fullDescription: "",
    category: "",
    thumbnailImage: "",
    bannerImage: ""
  });
  const [tempLocation, setTempLocation] = useState("");

  // --- Step 2 State: Subservices ---
  const [subservices, setSubservices] = useState([]);
  const [currentSubservice, setCurrentSubservice] = useState({
    name: "",
    slug: "",
    description: "",
    displayOrder: 1
  });
  const [selectedProductsForNewSub, setSelectedProductsForNewSub] = useState([]); // Products for the subservice being created

  // --- Step 2 & 3 Combined State: Management ---
  const [activeSubserviceIdx, setActiveSubserviceIdx] = useState(null);
  const [selectedProductsPerSub, setSelectedProductsPerSub] = useState({});
  const [productSearch, setProductSearch] = useState("");
  const [viewProduct, setViewProduct] = useState(null);

  // Variant Selection State
  const [variantProduct, setVariantProduct] = useState(null);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [isLoadingVariants, setIsLoadingVariants] = useState(false);
  const [activeSubIdForMapping, setActiveSubIdForMapping] = useState(null);
  const [isMappingForNewSub, setIsMappingForNewSub] = useState(false);

  // --- Data Fetching ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForServiceAdd"],
    queryFn: () => fetchCategories({ type: "service", isActive: true })
  });

  const categories = useMemo(() => {
    if (!categoriesRes) return [];
    const raw = categoriesRes.categories || categoriesRes.data || categoriesRes;
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      list = raw.data;
    } else if (typeof raw === 'object' && raw !== null) {
      const possibleKeys = Object.keys(raw).filter(k => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }
    return list;
  }, [categoriesRes]);

  const { data: locationsRes = [] } = useQuery({
    queryKey: ["serviceLocations"],
    queryFn: fetchLocations
  });
  const locationsList = Array.isArray(locationsRes) ? locationsRes : (locationsRes?.data || []);

  const { data: productsRes = [] } = useQuery({
    queryKey: ["allProductsForMapping"],
    queryFn: () => fetchProducts({ limit: 1000 })
  });
  const allProducts = Array.isArray(productsRes) ? productsRes : (productsRes?.products || productsRes?.data || []);

  const filteredProducts = useMemo(() => {
    const list = allProducts;
    const searchMatches = list.filter(p => !productSearch || p.name?.toLowerCase().includes(productSearch.toLowerCase()));

    // Attempt location filtering
    const locationMatches = searchMatches.filter(p => {
      if (serviceData.locations.length === 0) return true;
      return p.variants?.some(v => {
        const vLoc = (v.location || "").toString().toLowerCase();
        return serviceData.locations.some(loc => (loc || "").toString().toLowerCase() === vLoc);
      });
    });

    // Fallback: If location filter leaves 0 products, but there ARE products matching search, show all search matches
    return (locationMatches.length === 0 && searchMatches.length > 0) ? searchMatches : locationMatches;
  }, [allProducts, serviceData.locations, productSearch]);

  // Image Uploads
  const handleImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        setServiceData(prev => ({ ...prev, [type]: url }));
      } else {
        toast.error("Failed to get image URL from server");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateService = async () => {
    if (
      !serviceData.name ||
      !serviceData.category ||
      !serviceData.shortDescription ||
      !serviceData.thumbnailImage ||
      !serviceData.bannerImage ||
      serviceData.locations.length === 0
    ) {
      return toast.error("Please fill all required fields (Name, Category, Cities, Thumbnail, Banner, Short Description)");
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...serviceData,
        locations: serviceData.locations.map(l => String(l).toLowerCase()),
        isActive: true,
        subServices: []
      };
      console.log("[DEBUG] Creating service with payload:", payload);
      const res = await createService(payload);
      const id = findId(res);
      if (id) {
        setServiceId(id);
        setCurrentStep(2);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddSubservice = async () => {
    if (!currentSubservice.name || !currentSubservice.slug) {
      return toast.error("Name and Slug are required");
    }
    setIsSubmitting(true);
    try {
      const res = await createSubservice(serviceId, currentSubservice);
      console.log("[DEBUG] Subservice Create RAW Response:", res);
      const subRes = res.data?.data || res.data || res;

      let subId = null;
      if (subRes.subServices && Array.isArray(subRes.subServices)) {
        const lastSub = subRes.subServices[subRes.subServices.length - 1];
        subId = findId(lastSub);
      } else {
        subId = findId(subRes);
      }
      console.log("[DEBUG] Extracted SubId for mapping:", subId);

      if (!subId) {
        toast.error("Failed to resolve subservice ID from server response.");
        return;
      }

      if (selectedProductsForNewSub.length > 0) {
        const validVariants = selectedProductsForNewSub.filter(v => v.variantId);
        console.log("[DEBUG] Mapping Payload:", validVariants);
        await addSubserviceProducts(serviceId, subId, validVariants, false);
        setSelectedProductsPerSub(prev => ({
          ...prev,
          [subId]: validVariants
        }));
      }

      const newSubData = subRes.subServices ? subRes.subServices[subRes.subServices.length - 1] : subRes;
      const newSub = {
        ...newSubData,
        _id: subId,
        name: currentSubservice.name,
        slug: currentSubservice.slug
      };

      setSubservices(prev => [...prev, newSub]);
      setCurrentSubservice({ name: "", slug: "", description: "", displayOrder: subservices.length + 2 });
      setSelectedProductsForNewSub([]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveSubservice = (subId) => {
    if (!window.confirm("Are you sure?")) return;
    setSubservices(prev => prev.filter(s => s._id !== subId));
    setSelectedProductsPerSub(prev => {
      const next = { ...prev };
      delete next[subId];
      return next;
    });
  };

  const handleSaveSubProducts = async (sub) => {
    const sId = sub._id;
    const productIds = selectedProductsPerSub[sId] || [];
    setIsSubmitting(true);
    try {
      await addSubserviceProducts(serviceId, sId, productIds);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProductClick = async (product, subId, isForNew = false) => {
    const contextLoc = serviceData.locations[0] || "";
    if (!contextLoc) {
      return toast.error("Please add at least one location to the service first.");
    }
    setActiveSubIdForMapping(subId);
    setIsMappingForNewSub(isForNew);
    setIsLoadingVariants(true);

    try {
      const pId = findId(product);
      const contextLoc = String(serviceData.locations[0] || "").toLowerCase();
      console.log("[DEBUG] Fetching variants for location:", contextLoc);
      
      const response = await fetchProductDetailsByLocation(pId, contextLoc);

      // Match user's JSON: { success: true, data: { _id, name, variants: [...] } }
      const prodData = response?.data || response;

      if (prodData && prodData.variants) {
        setVariantProduct(prodData);
        setIsVariantModalOpen(true);
      } else {
        toast.error("No variants found in API response.");
      }
    } catch (err) {
      console.error("Error fetching product variants:", err);
      toast.error("Failed to load product variants.");
    } finally {
      setIsLoadingVariants(false);
    }
  };

  const handleSelectVariant = (variantId) => {
    toggleProductSelection(activeSubIdForMapping, variantId, isMappingForNewSub);
  };

  const toggleProductSelection = (subId, variantId, isForNew = false) => {
    const vid = findId(variantId);
    if (isForNew) {
      setSelectedProductsForNewSub(prev => {
        const exists = prev.find(v => findId(v.variantId) === vid);
        if (exists) {
          return prev.filter(v => findId(v.variantId) !== vid);
        }
        const displayOrder = prev.length + 1;
        return [...prev, { variantId: vid, isRemovable: false, isEditable: true, quantity: 1, displayOrder }];
      });
    } else {
      setSelectedProductsPerSub(prev => {
        const currentList = prev[subId] || [];
        const exists = currentList.find(v => findId(v.variantId) === vid);
        if (exists) {
          return { ...prev, [subId]: currentList.filter(v => findId(v.variantId) !== vid) };
        }
        const displayOrder = currentList.length + 1;
        return {
          ...prev,
          [subId]: [...currentList, { variantId: vid, isRemovable: false, isEditable: true, quantity: 1, displayOrder }]
        };
      });
    }
  };

  const handleUpdateVariantMetadata = (subId, variantId, field, value, isForNew = false) => {
    const vid = findId(variantId);
    if (isForNew) {
      setSelectedProductsForNewSub(prev =>
        prev.map(v => findId(v.variantId) === vid ? { ...v, [field]: value } : v)
      );
    } else {
      setSelectedProductsPerSub(prev => {
        const currentList = prev[subId] || [];
        return {
          ...prev,
          [subId]: currentList.map(v => findId(v.variantId) === vid ? { ...v, [field]: value } : v)
        };
      });
    }
  };

  const renderProductCard = (product, isPicked, onClickToggle) => {
    const isThisCardLoading = isLoadingVariants && variantProduct?._id === product._id;

    const representsSelection = (v) => currentList.some(m => findId(m.variantId) === findId(v));
    const isAnyVariantPicked = productVariants.some(v => representsSelection(v));

    return (
      <div
        key={product._id}
        className={`${styles.miniProdCard} ${isAnyVariantPicked ? styles.picked : ""}`}
        onClick={() => handleProductClick(product, activeSubserviceIdx, false)}
      >
        <div className={styles.pCardImg}>
          {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <Package size={20} />}
          {isThisCardLoading && (
            <div className={styles.cardLoader}>
              <Loader2 size={16} className="gx-spin" />
            </div>
          )}
          <div
            className={`${styles.selectionIcon} ${isAnyVariantPicked ? styles.isPicked : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              handleProductClick(product, activeSubserviceIdx, isMappingForNewSub);
            }}
          >
            {isAnyVariantPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
          </div>
          <div className={styles.viewDetailHint}>
            <Eye size={12} /> Select Variant
          </div>
        </div>
        <div className={styles.pCardInfo}>
          <span className={styles.mName}>{product.name}</span>
          <span className={styles.mCat}>{product.categoryName || product.category}</span>
        </div>
      </div>
    );
  };

  const renderStepIndicator = () => (
    <div className={styles.stepperWrapper}>
      {STEPS.map((step, idx) => (
        <div key={step.id} className={`${styles.stepItem} ${currentStep >= step.id ? styles.active : ""}`}>
          <div className={styles.stepCircle}>
            {currentStep > step.id ? <CheckCircle2 size={20} /> : step.icon}
          </div>
          <span className={styles.stepName}>{step.name}</span>
          {idx < STEPS.length - 1 && <div className={styles.stepLine} />}
        </div>
      ))}
    </div>
  );

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <button onClick={() => navigate("/services")} className={styles.backBtn}>
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className={styles.title}>Create New Service</h1>
          <p className={styles.subtitle}>Unified workflow for faster service launch</p>
        </div>
      </div>

      {renderStepIndicator()}

      <div className={styles.contentCard}>
        {currentStep === 1 && (
          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <h3>SERVICE BASICS</h3>
            </div>
            <div className="gx-input-grid">
              <div className="gx-input-group">
                <label className="gx-label">SERVICE NAME</label>
                <input type="text" className="gx-input" placeholder="e.g. Asthi Visarjan" value={serviceData.name} onChange={(e) => setServiceData({ ...serviceData, name: e.target.value })} />
              </div>
              <div className="gx-input-group">
                <label className="gx-label">CATEGORY</label>
                <select className="gx-select" value={serviceData.category} onChange={(e) => setServiceData({ ...serviceData, category: e.target.value })}>
                  <option value="">Select Category</option>
                  {categories.map(cat => <option key={cat._id} value={cat.label || cat.name || cat.value}>{cat.label || cat.name || cat.value}</option>)}
                </select>
              </div>
            </div>
            <div className="gx-input-group">
              <label className="gx-label">LOCATION</label>
              <div className={styles.locationSelector}>
                <select
                  className="gx-select"
                  value={serviceData.locations[0] || ""}
                  onChange={(e) => setServiceData({ ...serviceData, locations: e.target.value ? [e.target.value] : [] })}
                >
                  <option value="">Select Location...</option>
                  {locationsList.map(l => <option key={l._id} value={l.name || l.cityName}>{l.name || l.cityName}</option>)}
                </select>
              </div>
            </div>
            <div className="gx-input-group">
              <label className="gx-label">SHORT DESCRIPTION (REQUIRED)</label>
              <input
                type="text"
                className="gx-input"
                placeholder="Brief summary for list view..."
                value={serviceData.shortDescription}
                onChange={(e) => setServiceData({ ...serviceData, shortDescription: e.target.value })}
              />
            </div>

            <div className="gx-input-group">
              <label className="gx-label">FULL DESCRIPTION</label>
              <RichTextEditor 
                value={serviceData.fullDescription} 
                onChange={(html) => setServiceData({ ...serviceData, fullDescription: html })}
                placeholder="Detailed service explanation..."
              />
            </div>

            <div className="gx-input-grid">
              <div className={styles.imageBox}>
                <label className="gx-label">THUMBNAIL IMAGE *</label>
                <div className={styles.uploadContainer}>
                  <label className={styles.uploadStrip}>
                    <Plus size={20} />
                    <span>{serviceData.thumbnailImage ? "Change Thumbnail" : "Upload Thumbnail"}</span>
                    <input type="file" hidden onChange={(e) => handleImageUpload(e, "thumbnailImage")} />
                  </label>
                  {serviceData.thumbnailImage && (
                    <div className={styles.previewBox}>
                      <img src={serviceData.thumbnailImage} alt="Thumbnail Preview" />
                      <button className={styles.removeImg} onClick={() => setServiceData({ ...serviceData, thumbnailImage: "" })}>
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.imageBox}>
                <label className="gx-label">BANNER IMAGE</label>
                <div className={styles.uploadContainer}>
                  <label className={styles.uploadStrip}>
                    <Plus size={20} />
                    <span>{serviceData.bannerImage ? "Change Banner" : "Upload Banner"}</span>
                    <input type="file" hidden onChange={(e) => handleImageUpload(e, "bannerImage")} />
                  </label>
                  {serviceData.bannerImage && (
                    <div className={styles.previewBox}>
                      <img src={serviceData.bannerImage} alt="Banner Preview" />
                      <button className={styles.removeImg} onClick={() => setServiceData({ ...serviceData, bannerImage: "" })}>
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.footerActions}>
              <button className="gx-btn-neutral" onClick={() => navigate("/services")}>Cancel</button>
              <button className="gx-btn-primary" onClick={handleCreateService} disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="gx-spin" size={18} /> : "Save & Continue"} <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <h3>MANAGE SUBSERVICES</h3>
            </div>

            {/* Simple list of added subservices */}
            {subservices.length > 0 && (
              <div className={styles.addedSubList}>
                <h4>Added Sub-services ({subservices.length})</h4>
                <div className={styles.simpleBadgeCloud}>
                  {subservices.map((sub) => (
                    <div key={sub._id} className={styles.simpleSubBadge}>
                      <Layers size={14} />
                      <span>{sub.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* INTEGRATED CREATION FORM: Pick products WHILE creating */}
            <div className={styles.advancedCreationForm}>
              <div className={styles.formTitle}>
                <Plus size={18} /> <span>Create New Subservice</span>
              </div>
              <div className="gx-input-grid">
                <div className="gx-input-group">
                  <label className="gx-label">NAME</label>
                  <input
                    type="text"
                    className="gx-input"
                    placeholder="e.g. Standard Ritual"
                    value={currentSubservice.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                      setCurrentSubservice({ ...currentSubservice, name, slug });
                    }}
                  />
                </div>
              </div>

              <div className="gx-input-grid">
                <div className="gx-input-group">
                  <label className="gx-label">DESCRIPTION</label>
                  <RichTextEditor 
                    value={currentSubservice.description} 
                    onChange={(html) => setCurrentSubservice({ ...currentSubservice, description: html })}
                    placeholder="Brief workflow description..."
                  />
                </div>
              </div>


              {/* Product Selection for the New Subservice */}
              <div className={styles.productPickerSection}>
                <label className="gx-label">Pick Products for this Subservice ({selectedProductsForNewSub.length} selected)</label>
                <div className={styles.pSearchInline}>
                  <Search size={14} />
                  <input placeholder="Search products to map..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} />
                </div>
                <div className={styles.miniProductGrid}>
                  {filteredProducts.map(product => {
                    const productVariants = product.variants || [];
                    const isAnyVariantPicked = productVariants.some(v => 
                      selectedProductsForNewSub.some(m => findId(m.variantId) === findId(v))
                    );

                    return (
                      <div
                        key={product._id}
                        className={`${styles.miniProdCard} ${isAnyVariantPicked ? styles.picked : ""}`}
                        onClick={() => handleProductClick(product, null, true)}
                      >
                        <div className={styles.miniProdHeaderSimple}>
                          <span className={styles.mName}>{product.name}</span>
                          <div className={`${styles.selectionIconSimple} ${isAnyVariantPicked ? styles.isPicked : ""}`}>
                            {isAnyVariantPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                          </div>
                        </div>
                        <span className={styles.mCat}>{product.categoryName || product.category}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button className={styles.createSubFullBtn} onClick={handleAddSubservice} disabled={isSubmitting || !currentSubservice.name}>
                {isSubmitting ? <Loader2 size={18} className="gx-spin" /> : <Plus size={18} />}
                Add Subservice
              </button>
            </div>

            <div className={styles.footerActions} style={{ marginTop: '50px' }}>
              <button className="gx-btn-neutral" onClick={() => setCurrentStep(1)}><ArrowLeft size={16} /> Back</button>
              <button className="gx-btn-primary" onClick={() => navigate("/services")}>Complete Launch <ChevronRight size={18} /></button>
            </div>
          </div>
        )}
      </div>

      {/* Variant Selection Modal */}
      {isVariantModalOpen && variantProduct && (
        <div className={styles.modalOverlay} onClick={() => setIsVariantModalOpen(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <button className={styles.closeModal} onClick={() => setIsVariantModalOpen(false)}>
              <X size={20} />
            </button>
            <div className={styles.variantSelectionBody}>
              <div className={styles.variantProductInfo}>
                <div className={styles.variantTextInfo}>
                  <h3>{variantProduct.name}</h3>
                  <p className={styles.variantCat}>{variantProduct.category}</p>
                </div>
              </div>

              <div className={styles.variantListHeader}>
                <MapPin size={16} /> <span>Available variants (Context: {serviceData.locations[0] || "All"})</span>
              </div>

              <div className={styles.variantGrid}>
                {(() => {
                  const currentMapped = isMappingForNewSub
                    ? selectedProductsForNewSub
                    : (selectedProductsPerSub[activeSubIdForMapping] || []);
                  
                  const productVariantIds = (variantProduct.variants || []).map(v => findId(v));
                  const isAnyVariantOfThisProductSelected = currentMapped.some(m => productVariantIds.includes(findId(m.variantId)));

                  return (variantProduct.variants || []).map((v, idx) => {
                    const vId = findId(v);
                    const selection = currentMapped.find(m => findId(m.variantId) === vId);
                    const isSelected = !!selection;
                    const isContextLocation = v.location?.toLowerCase() === (serviceData.locations[0] || "").toLowerCase();

                    return (
                      <div
                        key={vId || idx}
                        className={`${styles.variantCardPremium} ${isSelected ? styles.vSelected : ""} ${isContextLocation ? styles.vLocationMatch : ""}`}
                      >
                        <div className={styles.vLocGroup} onClick={() => handleSelectVariant(vId)}>
                          <MapPin size={12} />
                          <span className={styles.vLocation}>{v.location}</span>
                          {isSelected && <CheckCircle2 size={16} color="#1089CB" />}
                        </div>
                        <div className={styles.vTierName}>{v.tier || "Standard"}</div>
                        <div className={styles.vPrice}>₹{v.price}</div>
                        
                        {isSelected && (
                          <div className={styles.vMetadataActions}>
                            <label className={styles.vMetaCheck}>
                              <span>Removable</span>
                              <div className={styles.switch}>
                                <input
                                  type="checkbox"
                                  checked={selection.isRemovable}
                                  onChange={(e) => handleUpdateVariantMetadata(activeSubIdForMapping, vId, "isRemovable", e.target.checked, isMappingForNewSub)}
                                />
                                <span className={styles.slider}></span>
                              </div>
                            </label>
                            <label className={styles.vMetaCheck}>
                              <span>Editable</span>
                              <div className={styles.switch}>
                                <input
                                  type="checkbox"
                                  checked={selection.isEditable}
                                  onChange={(e) => handleUpdateVariantMetadata(activeSubIdForMapping, vId, "isEditable", e.target.checked, isMappingForNewSub)}
                                />
                                <span className={styles.slider}></span>
                              </div>
                            </label>
                          </div>
                        )}

                        <button 
                          className={isSelected ? styles.vRemoveBtn : styles.vSelectBtn}
                          onClick={() => handleSelectVariant(vId)}
                          disabled={!isSelected && isAnyVariantOfThisProductSelected}
                          style={(!isSelected && isAnyVariantOfThisProductSelected) ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                        >
                          {isSelected ? "Remove Item" : isAnyVariantOfThisProductSelected ? "Locked" : "Select Variant"}
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddServicePage;
