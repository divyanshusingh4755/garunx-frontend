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
  addSubserviceProducts 
} from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchProducts, fetchSingleProduct } from "../../services/productServices";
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
    if (obj.$oid) return obj.$oid;
    const possibleId = obj._id || obj.id;
    if (possibleId && typeof possibleId === "object" && possibleId.$oid) return possibleId.$oid;
    if (possibleId && typeof possibleId === "string") return possibleId;
    return null;
  };

  const routerLocation = useLocation();
  const [activeTab, setActiveTab] = useState("Details");
  const [selectedLocation, setSelectedLocation] = useState(routerLocation.state?.initialLocation || "");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const [expandedMappingId, setExpandedMappingId] = useState(null);
  const [activeSubForMapping, setActiveSubForMapping] = useState(null);
  const [tempMappings, setTempMappings] = useState({}); // Stores Variant IDs per subservice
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
    enabled: !!selectedLocation,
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
    queryFn: () => fetchCategories({ type: "service" })
  });
  const categoriesList = useMemo(() => {
    const raw = categoriesRes?.categories || categoriesRes?.data || categoriesRes;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [categoriesRes]);

  const { data: allProductsRes = [] } = useQuery({
    queryKey: ["allProductsForServiceDetail", id],
    queryFn: () => fetchProducts({
      limit: 1000,
      serviceId: id
    }),
    enabled: !!id
  });
  const allProducts = useMemo(() => {
    return Array.isArray(allProductsRes) ? allProductsRes : (allProductsRes?.products || allProductsRes?.data || []);
  }, [allProductsRes]);

  const filteredProducts = useMemo(() => {
    const list = allProducts;
    const searchMatches = list.filter(p => !productSearch || p.name?.toLowerCase().includes(productSearch.toLowerCase()));

    if (!selectedLocation) return searchMatches;

    // Filter products that have variants for the selected location
    const locationMatches = searchMatches.filter(p => {
      return p.variants?.some(v => {
        const vLoc = (v.location || "").toString().toLowerCase();
        return vLoc === selectedLocation.toLowerCase();
      });
    });

    // Fallback if no products found for this location
    return locationMatches.length === 0 ? searchMatches : locationMatches;
  }, [allProducts, selectedLocation, productSearch]);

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
        // Map variants correctly from nested objects or IDs
        const ids = (s.variants || s.variantIds || s.products || s.productIds || [])
            .map(item => findId(item))
            .filter(Boolean);
        newTemp[sid] = ids;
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
    
    const tid = toast.loading("Creating subservice...");
    try {
      const res = await createSubservice(id, newSubData);
      const subRes = res.data?.data || res.data || res;
      
      let newSubId = null;
      if (subRes.subServices && Array.isArray(subRes.subServices)) {
        const lastSub = subRes.subServices[subRes.subServices.length - 1];
        newSubId = findId(lastSub);
      } else {
        newSubId = findId(subRes);
      }

      if (newSubId && newSubSelectedVariants.length > 0) {
        await addSubserviceProducts(id, newSubId, newSubSelectedVariants);
      }

      toast.success("Subservice added successfully!", { id: tid });
      setIsAddingSubservice(false);
      setNewSubData({ name: "", slug: "", description: "" });
      setNewSubSelectedVariants([]);
      queryClient.invalidateQueries(["serviceDetail", id]);
    } catch (err) {
      toast.error("Failed to create subservice", { id: tid });
    }
  };

  const handleToggleVariant = (subId, variantId, isForNew = false) => {
    if (isForNew) {
      setNewSubSelectedVariants(prev => 
        prev.includes(variantId) ? prev.filter(id => id !== variantId) : [...prev, variantId]
      );
    } else {
      setTempMappings(prev => {
          const sid = String(subId);
          const current = prev[sid] || [];
          return {
              ...prev,
              [sid]: current.includes(variantId) ? current.filter(id => id !== variantId) : [...current, variantId]
          };
      });
    }
  };

  const handleSelectVariant = (variantId) => {
    handleToggleVariant(activeSubForMapping, variantId, isAddingSubservice);
    setIsVariantModalOpen(false);
  };

  const handleSaveProducts = async (subId) => {
    const variantIds = tempMappings[String(subId)] || [];
    try {
      await addSubserviceProducts(id, subId, variantIds);
      queryClient.invalidateQueries({ queryKey: ["serviceDetail", id] });
      setExpandedMappingId(null);
    } catch (error) {
      // API error toast is already handled in service layer
    }
  };

  const handleProductClick = async (product, subId) => {
    if (!selectedLocation) return toast.error("Select location first");
    setActiveSubForMapping(subId);
    setIsLoadingVariants(true);
    try {
        const fullProd = await fetchSingleProduct(findId(product), selectedLocation);
        const prodData = fullProd.data || fullProd;
        if (prodData && prodData.variants) {
            setVariantProduct(prodData);
            setIsVariantModalOpen(true);
        } else {
            toast.error("No variants found for this product.");
        }
    } catch (err) {
        toast.error("Failed to load variants");
    } finally {
        setIsLoadingVariants(false);
    }
  };

  const handleMainImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    const tid = toast.loading(`Uploading ${type}...`);
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        updateMutation.mutate({ [type]: url });
        toast.success(`${type} updated!`, { id: tid });
      }
    } catch (err) {
      toast.error("Upload failed", { id: tid });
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
                  { label: "Service Slug", key: "slug", value: serviceData.slug, canEdit: false },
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
                      <div className="gx-input-group">
                        <label className="gx-label">SLUG (URL KEY)</label>
                        <input
                          type="text"
                          className="gx-input-read"
                          value={newSubData.slug}
                          readOnly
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
                        const isAnyPicked = (p.variants || []).some(v => newSubSelectedVariants.includes(v._id || v.id));
                        return (
                          <div key={p._id} className={`${styles.miniProdCard} ${isAnyPicked ? styles.picked : ""}`} onClick={() => handleProductClick(p, null)}>
                            <div className={styles.pCardImg}>
                              <img src={p.imageUrl} alt="" />
                              {isLoadingVariants && variantProduct?._id === p._id && (
                                  <div className={styles.cardLoader}><Loader2 size={16} className="gx-spin" /></div>
                              )}
                              <div className={`${styles.selectionIcon} ${isAnyPicked ? styles.isPicked : ""}`}>
                                {isAnyPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                              </div>
                            </div>
                            <span className={styles.pName}>{p.name}</span>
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
                                    <span className={styles.pName}>{prod.name}</span>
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
                              const currentMappedIds = tempMappings[subId] || [];
                              const isAnyPicked = (p.variants || []).some(v => currentMappedIds.includes(v._id || v.id));
                              
                              return (
                                <div key={p._id} className={`${styles.miniProdCard} ${isAnyPicked ? styles.picked : ""}`} onClick={() => handleProductClick(p, subId)}>
                                  <div className={styles.pCardImg}>
                                    <img src={p.imageUrl} alt="" />
                                    {isLoadingVariants && variantProduct?._id === p._id && (
                                        <div className={styles.cardLoader}><Loader2 size={16} className="gx-spin" /></div>
                                    )}
                                    <div className={`${styles.selectionIcon} ${isAnyPicked ? styles.isPicked : ""}`}>
                                      {isAnyPicked ? <CheckCircle2 size={16} /> : <Plus size={16} />}
                                    </div>
                                  </div>
                                  <span className={styles.pName}>{p.name}</span>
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
              <img src={variantProduct.imageUrl} className={styles.variantProdImg} alt="" />
              <div>
                <h3>{variantProduct.name}</h3>
                <p>{variantProduct.categoryName || variantProduct.category}</p>
              </div>
            </div>
            <div className={styles.variantGrid}>
              {variantProduct.variants?.map((v, i) => {
                const isSelected = (tempMappings[activeSubForMapping] || []).includes(v._id);
                const isMatch = v.location?.toLowerCase() === selectedLocation?.toLowerCase();
                return (
                  <div key={v._id || i} className={`${styles.variantCardPremium} ${isSelected ? styles.vSelected : ""} ${isMatch ? styles.vLocationMatch : ""}`} onClick={() => handleSelectVariant(v._id)}>
                    <div className={styles.vLocGroup}>
                        <MapPin size={12} />
                        <span className={styles.vLocation}>{v.location}</span>
                        {isSelected && <CheckCircle2 size={16} color="#1089CB" />}
                    </div>
                    <div className={styles.vTierName}>{v.tier || "Standard"}</div>
                    <div className={styles.vPrice}>₹{v.price}</div>
                    <button className={isSelected ? styles.vRemoveBtn : styles.vSelectBtn}>{isSelected ? "Remove" : "Select Variant"}</button>
                  </div>
                );
              })}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ServiceDetail;
