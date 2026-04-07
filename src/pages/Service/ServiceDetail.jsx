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
  Info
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
import Modal from "../../components/UI/Modal/Modal";
import Loader from "../../components/UI/Loader/Loader";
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
  const [editingSubField, setEditingSubField] = useState(null);
  const [editSubValue, setEditSubValue] = useState("");
  const [tempMappings, setTempMappings] = useState({}); // Stores Variant IDs per subservice
  const [productSearch, setProductSearch] = useState("");

  // Variant Selection State
  const [variantProduct, setVariantProduct] = useState(null);
  const [isVariantModalOpen, setIsVariantModalOpen] = useState(false);
  const [isLoadingVariants, setIsLoadingVariants] = useState(false);
  const [activeSubForMapping, setActiveSubForMapping] = useState(null);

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
    if (!productSearch) return allProducts;
    return allProducts.filter(p => p.name?.toLowerCase().includes(productSearch.toLowerCase()));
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
      setEditingSubField(null);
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

  const handleToggleVariant = (subId, variantId) => {
    setTempMappings(prev => {
        const sid = String(subId);
        const current = prev[sid] || [];
        return {
            ...prev,
            [sid]: current.includes(variantId) ? current.filter(id => id !== variantId) : [...current, variantId]
        };
    });
  };

  const handleSelectVariant = (variantId) => {
    handleToggleVariant(activeSubForMapping, variantId);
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
                  { label: "Service Name", key: "name", value: serviceData.name },
                  { label: "Service Category", key: "category", value: serviceData.category, type: "select" },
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
                        <button className={styles.editBtnGhost} onClick={() => { setEditingField(field.key); setEditValue(field.value || ""); }}>
                          <Pencil size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className={styles.descSection}>
                {[
                  { label: "Short Description", key: "shortDescription", value: serviceData.shortDescription, type: "textarea" },
                  { label: "Full Description", key: "fullDescription", value: serviceData.fullDescription, type: "textarea" },
                ].map((field) => (
                  <div key={field.key} className={styles.detailRow}>
                    <label className={styles.fieldLabel}>{field.label}</label>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        <textarea className={styles.inlineInput} value={editValue} onChange={(e) => setEditValue(e.target.value)} autoFocus rows={5} />
                        <Check size={16} className={styles.saveIcon} onClick={() => handleUpdate(field.key)} />
                        <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                      </div>
                    ) : (
                      <div className={styles.valueWithIcon}>
                        <div className={styles.descriptionValue}>{field.value || "N/A"}</div>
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
                  <div className={styles.mediaFrame}>
                    <img src={serviceData.thumbnailImage || "/placeholder.png"} alt="Thumbnail" />
                  </div>
                </div>
                <div className={styles.mediaItem}>
                  <label>Banner Image</label>
                  <div className={styles.mediaFrame}>
                    <img src={serviceData.bannerImage || "/placeholder.png"} alt="Banner" />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.subservicesStack}>
              {subServices.map((ss) => {
                const subId = findId(ss);
                const isMappingExpanded = expandedMappingId === subId;
                return (
                  <div key={subId} className={styles.subserviceCard}>
                    <div className={styles.subCardHeader}>
                      <div className={styles.subMainContent}>
                        {ss.thumbnailImage && (
                          <img src={ss.thumbnailImage} className={styles.subThumbnail} alt="" />
                        )}
                        <div className={styles.subTextInfo}>
                          {editingField === `subName_${subId}` ? (
                            <div className={styles.subEditInputGroup}>
                              <input 
                                className={styles.subInlineInput} 
                                value={editValue} 
                                onChange={(e) => setEditValue(e.target.value)} 
                                autoFocus 
                              />
                              <Check size={16} className={styles.saveIcon} onClick={() => { handleSubUpdate(ss, "name", editValue); setEditingField(null); }} />
                              <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <div className={styles.subTitleRow}>
                              <h4 className={styles.subTitle}>{ss.name}</h4>
                              <Pencil size={12} className={styles.subEditIcon} onClick={() => { setEditingField(`subName_${subId}`); setEditValue(ss.name); }} />
                            </div>
                          )}

                          {editingField === `subDesc_${subId}` ? (
                            <div className={styles.subEditInputGroup}>
                              <textarea 
                                className={styles.subInlineTextarea} 
                                value={editValue} 
                                onChange={(e) => setEditValue(e.target.value)} 
                                autoFocus 
                                rows={2}
                              />
                              <Check size={16} className={styles.saveIcon} onClick={() => { handleSubUpdate(ss, "description", editValue); setEditingField(null); }} />
                              <X size={16} className={styles.cancelIcon} onClick={() => setEditingField(null)} />
                            </div>
                          ) : (
                            <div className={styles.subDescRow}>
                              <p className={styles.subDesc}>{ss.description || ss.shortDescription || "No description provided."}</p>
                              <Pencil size={12} className={styles.subEditIcon} onClick={() => { setEditingField(`subDesc_${subId}`); setEditValue(ss.description || ss.shortDescription || ""); }} />
                            </div>
                          )}
                        </div>
                      </div>
                      <button className={styles.mapBtnIcon} onClick={() => setExpandedMappingId(isMappingExpanded ? null : subId)}>
                        <Package size={14} /> {isMappingExpanded ? "Close" : "Map Items"}
                      </button>
                    </div>

                    {!isMappingExpanded && (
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
