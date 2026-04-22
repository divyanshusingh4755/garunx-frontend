import React, { useState, useMemo, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  ArrowLeft, 
  Pencil, 
  Check, 
  X, 
  Loader2, 
  Package as PackageIcon, 
  MapPin, 
  Layers,
  CheckCircle,
  AlertCircle,
  Bold,
  Type,
  List,
  ListOrdered,
  Upload
} from "lucide-react";
import { toast } from "react-hot-toast";
import { fetchPackageDetail, updatePackage, updatePackageStatus } from "../../services/packageServices";
import { fetchServices } from "../../services/serviceServices";
import { fetchLocations, uploadLocationImage } from "../../services/locationServices";
import styles from "./packageDetail.module.css";

// Robust ID normalization
const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  if (typeof obj === "object" && obj._id) return findId(obj._id);
  return obj.id || obj._id || obj;
};

const PackageDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  // UI States
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [isEditingInclusions, setIsEditingInclusions] = useState(false);
  const [tempLocations, setTempLocations] = useState([]);
  const [tempServices, setTempServices] = useState([]);

  // --- Data Fetching ---
  const { data: pkg, isLoading, isError } = useQuery({
    queryKey: ["packageDetail", id],
    queryFn: () => fetchPackageDetail(id)
  });

  const { data: allServicesRaw = [] } = useQuery({
    queryKey: ["allServicesForDetail"],
    queryFn: () => fetchServices({})
  });

  const { data: allLocationsRaw = [] } = useQuery({
    queryKey: ["allLocationsForDetail"],
    queryFn: () => fetchLocations()
  });

  // --- Memos ---
  const allServices = useMemo(() => {
    const raw = allServicesRaw.packages || allServicesRaw.data || allServicesRaw;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [allServicesRaw]);

  const allLocations = useMemo(() => {
    const raw = allLocationsRaw.locations || allLocationsRaw.data || allLocationsRaw;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [allLocationsRaw]);

  // --- Mutations ---
  const updateMutation = useMutation({
    mutationFn: (payload) => updatePackage(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", id]);
      queryClient.invalidateQueries(["packages"]);
      setEditingField(null);
    }
  });

  const statusMutation = useMutation({
    mutationFn: (isActive) => updatePackageStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", id]);
      queryClient.invalidateQueries(["packages"]);
    }
  });

  // --- Handlers ---
  const startEditing = (field, value) => {
    setEditingField(field);
    setEditValue(value || "");
  };

  const startEditingInclusions = () => {
    setTempLocations(pkg.locations || []);
    setTempServices(pkg.services || []);
    setIsEditingInclusions(true);
  };

  const handleSave = () => {
    // Spread existing package data to satisfy backend validation
    const { _id, __v, createdAt, updatedAt, ...rest } = pkg;
    
    // Ensure pricing has a valid structure to avoid "Invalid price type"
    const basePricing = pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 };
    let updatedPricing = { ...basePricing };

    if (editingField === "pricing.type") {
      updatedPricing.type = editValue;
    } else if (editingField === "pricing.fixedPrice") {
      updatedPricing.fixedPrice = parseInt(editValue) || 0;
    } else if (editingField === "pricing.discountPercentage") {
      updatedPricing.discountPercentage = parseInt(editValue) || 0;
    }

    // Construct final payload
    const payload = { ...rest };
    
    // Always provide pricing
    payload.pricing = updatedPricing;

    // Handle non-pricing fields
    if (!editingField.startsWith("pricing.")) {
        payload[editingField] = editValue;
    }
    
    updateMutation.mutate(payload);
  };

  const toggleService = (serviceId) => {
    const targetId = findId(serviceId);
    
    if (isEditingInclusions) {
        const exists = tempServices.find(s => findId(s.serviceId) === targetId);
        if (exists) {
            setTempServices(tempServices.filter(s => findId(s.serviceId) !== targetId));
        } else {
            setTempServices([...tempServices, { serviceId: targetId, displayOrder: tempServices.length }]);
        }
        return;
    }

    const current = pkg.services || [];
    const exists = current.find(s => findId(s.serviceId) === targetId);
    const { _id, __v, createdAt, updatedAt, ...rest } = pkg;
    let updatedServices;
    if (exists) {
      updatedServices = current.filter(s => findId(s.serviceId) !== targetId);
    } else {
      updatedServices = [...current, { serviceId: targetId, displayOrder: current.length }];
    }
    updateMutation.mutate({ ...rest, services: updatedServices, pricing: pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 } });
  };

  const toggleLocation = (locName) => {
    if (!locName) return;

    if (isEditingInclusions) {
        if (tempLocations[0] === locName) return;
        setTempLocations([locName]);
        setTempServices([]); // Clear services locally for new location
        return;
    }

    const currentLoc = pkg.locations?.[0] || "";
    if (currentLoc === locName) return;
    if (pkg.services?.length > 0) {
      if (!window.confirm("Changing the location will clear current services. Proceed?")) return;
    }
    const { _id, __v, createdAt, updatedAt, ...rest } = pkg;
    updateMutation.mutate({ ...rest, locations: [locName], services: [], pricing: pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 } });
  };

  const saveInclusions = () => {
    if (tempLocations.length === 0) return toast.error("Location is required");
    if (tempServices.length === 0) return toast.error("At least one service is required");
    
    const { _id, __v, createdAt, updatedAt, ...rest } = pkg;
    updateMutation.mutate({
        ...rest,
        locations: tempLocations,
        services: tempServices,
        pricing: pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 }
    });
    setIsEditingInclusions(false);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        // Spread existing package data
        const { _id, __v, createdAt, updatedAt, ...rest } = pkg;
        updateMutation.mutate({ 
            ...rest, 
            image: url,
            pricing: pkg.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 }
        });
      }
    } catch (err) {
      console.error("Image upload failed:", err);
    }
  };

  if (isLoading) return <div className={styles.loaderWrapper}><Loader2 className="gx-spin" size={40} /></div>;
  if (isError || !pkg) return (
    <div className={styles.container}>
      <button onClick={() => navigate("/manage-package")} className={styles.backBtn}>
        <ArrowLeft size={18} /> Back to List
      </button>
      <div className={styles.tableCard}>
        <h3 style={{ textAlign: "center", padding: "40px", color: "#707EAE" }}>Package not found.</h3>
      </div>
    </div>
  );

  return (
    <div className={styles.container}>
      <button onClick={() => navigate("/manage-package")} className={styles.backBtn}>
        <ArrowLeft size={18} /> Back to List
      </button>

      <div className={styles.tableCard}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "15px" }}>
          <div>
            <h2 className={styles.tableTitle}>Package Detail</h2>
            <p style={{ color: "#707EAE", fontSize: "14px", marginTop: "-15px" }}>{pkg.name}</p>
          </div>
          <div 
             className={pkg.isActive ? styles.statusBadgeActive : styles.statusBadgeInactive}
             onClick={() => statusMutation.mutate(!pkg.isActive)}
             style={{ cursor: "pointer" }}
          >
            {pkg.isActive ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            {pkg.isActive ? "Active" : "Inactive"}
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Details</span>
        </div>
        
        <div className={styles.detailsGridContainer}>
          {/* Left Column */}
          <div className={styles.detailColumn}>
             <EditableRow 
                label="Package Name" 
                field="name" 
                value={pkg.name} 
                isEditing={editingField === "name"}
                editValue={editValue}
                setEditValue={setEditValue}
                onStart={() => startEditing("name", pkg.name)}
                onSave={handleSave}
                onCancel={() => setEditingField(null)}
             />
             <EditableRow 
                label="Slug" 
                field="slug" 
                value={pkg.slug} 
                isEditing={false}
                canEdit={false}
             />
          </div>

          {/* Middle Column */}
          <div className={styles.detailColumn}>
             <EditableRow 
                label="Pricing Type" 
                field="pricing.type" 
                value={pkg.pricing?.type || "FIXED"} 
                isEditing={editingField === "pricing.type"}
                editValue={editValue}
                setEditValue={setEditValue}
                onStart={() => startEditing("pricing.type", pkg.pricing?.type)}
                onSave={handleSave}
                onCancel={() => setEditingField(null)}
                type="select"
                options={["FIXED", "DERIVED"]}
             />
             {pkg.pricing?.type === "FIXED" && (
                <EditableRow 
                   label="Fixed Price (₹)" 
                   field="pricing.fixedPrice" 
                   value={pkg.pricing?.fixedPrice} 
                   isEditing={editingField === "pricing.fixedPrice"}
                   editValue={editValue}
                   setEditValue={setEditValue}
                   onStart={() => startEditing("pricing.fixedPrice", pkg.pricing?.fixedPrice)}
                   onSave={handleSave}
                   onCancel={() => setEditingField(null)}
                   type="number"
                />
             )}
             <EditableRow 
                label="Discount (%)" 
                field="pricing.discountPercentage" 
                value={pkg.pricing?.discountPercentage || 0} 
                isEditing={editingField === "pricing.discountPercentage"}
                editValue={editValue}
                setEditValue={setEditValue}
                onStart={() => startEditing("pricing.discountPercentage", pkg.pricing?.discountPercentage || 0)}
                onSave={handleSave}
                onCancel={() => setEditingField(null)}
                type="number"
             />
          </div>

          {/* Right Column */}
          <div className={styles.detailColumn}>
             <EditableRow 
                label="Description" 
                field="description" 
                value={pkg.description} 
                isEditing={editingField === "description"}
                editValue={editValue}
                setEditValue={setEditValue}
                onStart={() => startEditing("description", pkg.description)}
                onSave={handleSave}
                onCancel={() => setEditingField(null)}
                type="html"
             />
          </div>
        </div>

        <div className={styles.inclusionSection}>
           <div className={styles.inclusionSectionHeader}>
              <h3 className={styles.sectionTitle}>Product Inclusions</h3>
              <div className={styles.sectionActions}>
                 {isEditingInclusions ? (
                    <>
                       <button className={styles.saveBtn} onClick={saveInclusions}>
                          <Check size={16} /> Save Inclusions
                       </button>
                       <button className={styles.cancelBtn} onClick={() => setIsEditingInclusions(false)}>
                          <X size={16} /> Cancel
                       </button>
                    </>
                 ) : (
                    <button className={styles.editInclusionBtn} onClick={startEditingInclusions}>
                       <Pencil size={14} /> Edit Inclusions
                    </button>
                 )}
              </div>
           </div>

           <div className={styles.inclusionGrid}>
             {/* Locations Management */}
             <div className={`${styles.managementBox} ${isEditingInclusions ? styles.isEditing : ""}`}>
                <div className={styles.boxHeader}>
                   <label><MapPin size={18} color="#1089CB" /> Primary Location</label>
                   {isEditingInclusions ? (
                      <select 
                        className={styles.miniSelect}
                        onChange={(e) => e.target.value && toggleLocation(e.target.value)}
                        value={tempLocations[0] || ""}
                      >
                        <option value="">Select Location...</option>
                        {allLocations.map(l => (
                          <option key={findId(l)} value={l.name}>{l.name}</option>
                        ))}
                      </select>
                   ) : (
                      <div className={styles.readOnlyHint}>Selected in Edit Mode</div>
                   )}
                </div>
                <div className={styles.chipGrid}>
                   {(isEditingInclusions ? tempLocations : pkg.locations)?.[0] ? (
                      <div className={styles.primaryLocChip}>
                        <MapPin size={14} />
                        <span>{(isEditingInclusions ? tempLocations : pkg.locations)[0]}</span>
                      </div>
                   ) : (
                      <p className={styles.emptyText}>No location selected.</p>
                   )}
                </div>
             </div>

             {/* Services Management */}
             <div className={`${styles.managementBox} ${isEditingInclusions ? styles.isEditing : ""}`}>
                <div className={styles.boxHeader}>
                   <label><Layers size={18} color="#1089CB" /> Included Services</label>
                  {isEditingInclusions ? (
                    <select 
                      className={styles.miniSelect}
                      onChange={(e) => e.target.value && toggleService(e.target.value)}
                      value=""
                    >
                      <option value="">+ Add Service</option>
                      {allServices.filter(s => {
                        const sId = findId(s);
                        const activeLoc = (tempLocations[0] || "").toLowerCase().trim();
                        if (!activeLoc) return false;

                        const isAvailableInLoc = Array.isArray(s.locations) && 
                                                 s.locations.some(l => {
                                                    if (!l) return false;
                                                    const lStr = typeof l === 'string' ? l : (l.name || String(l));
                                                    return lStr.toLowerCase().trim() === activeLoc;
                                                 });
                        
                        return isAvailableInLoc && 
                               !tempServices.some(curr => findId(curr.serviceId) === sId);
                      }).map(s => (
                        <option key={findId(s)} value={findId(s)}>{s.name}</option>
                      ))}
                    </select>
                  ) : (
                    <div className={styles.readOnlyHint}>Selected in Edit Mode</div>
                  )}
                </div>
                <div className={styles.chipGrid}>
                   {(isEditingInclusions ? tempServices : pkg.services)?.map((sel) => {
                     const selServiceId = findId(sel.serviceId);
                     const sObj = allServices.find(s => findId(s) === selServiceId);
                     return (
                       <div key={selServiceId} className={styles.detailChip}>
                         <span className={styles.orderBadge}>#{sel.displayOrder}</span>
                         {sObj?.name || selServiceId || "Unknown Service"}
                         {isEditingInclusions && (
                            <X size={14} className={styles.removeIcon} onClick={() => toggleService(selServiceId)} />
                         )}
                       </div>
                     );
                   })}
                   {(!(isEditingInclusions ? tempServices : pkg.services)?.length) && (
                     <p className={styles.emptyText}>No services mapped.</p>
                   )}
                </div>
             </div>
           </div>
        </div>

        <div className={styles.imageSectionBottom}>
          <label className={styles.fieldLabel}>Package Image</label>
          <div 
            className={styles.detailImageContainer}
            onClick={() => document.getElementById("pkgDetailImageInput").click()}
          >
            {pkg.image ? (
              <div className={styles.detailImageWrapper}>
                <img 
                  src={pkg.image} 
                  alt="Package" 
                  className={styles.detailPreviewImg} 
                />
                <div className={styles.imageEditOverlay}>
                  <Upload size={20} />
                  <span>Change Image</span>
                </div>
              </div>
            ) : (
              <div className={styles.detailImageFallback}>
                <PackageIcon size={48} color="#a3aed0" />
                <span>Upload Image</span>
              </div>
            )}
            <input 
              id="pkgDetailImageInput" 
              type="file" 
              hidden 
              accept="image/*" 
              onChange={handleImageUpdate} 
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Sub-component for Editable Row ---
const EditableRow = ({ label, value, isEditing, editValue, setEditValue, onStart, onSave, onCancel, type = "text", options = [], canEdit = true }) => {
  const editorialRef = useRef(null);

  useEffect(() => {
    if (isEditing && type === "html" && editorialRef.current) {
        // Only set the initial HTML when editing starts
        // We use editValue which was initialized in onStart
        editorialRef.current.innerHTML = editValue || "";
    }
  }, [isEditing, type]); // Only run when editing state toggles

  return (
    <div className={styles.detailRow}>
      <label className={styles.fieldLabel}>{label}</label>
      <div className={styles.fieldValueContainer}>
         {isEditing ? (
           <div className={styles.editInputGroup}>
              {type === "html" ? (
                <div className={styles.rteContainer}>
                  <div className={styles.rteToolbar}>
                    <button type="button" onClick={() => document.execCommand('formatBlock', false, 'h3')} title="Heading"><Type size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('bold', false, null)} title="Bold"><Bold size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('insertUnorderedList', false, null)} title="Bullet List"><List size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('insertOrderedList', false, null)} title="Numbered List"><ListOrdered size={16} /></button>
                  </div>
                  <div 
                    ref={editorialRef}
                    className={styles.rteEditor}
                    contentEditable
                    onInput={(e) => setEditValue(e.currentTarget.innerHTML)}
                  />
                </div>
              ) : type === "textarea" ? (
                <textarea 
                   className={styles.inlineTextarea}
                   value={editValue}
                   onChange={(e) => setEditValue(e.target.value)}
                   autoFocus
                />
              ) : type === "select" ? (
                <select 
                   className={styles.inlineSelect}
                   value={editValue}
                   onChange={(e) => setEditValue(e.target.value)}
                   autoFocus
                >
                   {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : (
                <input 
                  type={type}
                  className={styles.inlineInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  autoFocus
                />
              )
            }
              <div className={styles.editActions}>
                 <button className={styles.saveBtn} onClick={onSave}><Check size={16} /></button>
                 <button className={styles.cancelBtn} onClick={onCancel}><X size={16} /></button>
              </div>
           </div>
         ) : (
           <div className={styles.displayValueGroup}>
              {type === "html" ? (
                <div className={styles.htmlContentDisplay} dangerouslySetInnerHTML={{ __html: value || "Not Set" }} />
              ) : (
                <span className={styles.fieldDisplayValue}>{value || "Not Set"}</span>
              )}
              {canEdit && (
                <button className={styles.inlineEditBtn} onClick={onStart}>
                  <Pencil size={14} />
                </button>
              )}
           </div>
         )}
      </div>
    </div>
  );
};

export default PackageDetail;
