import React, { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Layers, MapPin, Plus, Bold, Type, List, ListOrdered, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { fetchServices } from "../../services/serviceServices";
import { fetchLocations, uploadLocationImage } from "../../services/locationServices";
import localStyles from "./package.module.css"; 
import { toast } from "react-hot-toast";

// Robust ID normalization
const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  if (typeof obj === "object" && obj._id) return findId(obj._id);
  return obj.id || obj._id || obj;
};

const AddPackageModal = ({ onClose, onSubmit, initialData }) => {
  const isEdit = !!initialData;
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    slug: initialData?.slug || "",
    image: initialData?.image || "",
    description: initialData?.description || "",
    services: initialData?.services || [],
    locations: initialData?.locations || [],
    pricing: initialData?.pricing || { type: "FIXED", fixedPrice: 0, discountPercentage: 0 }
  });

  // Robust slug generator
  const generateSlug = (name) => {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "") // Remove special chars
      .replace(/[\s_-]+/g, "-") // Replace spaces/underscores with hyphens
      .replace(/^-+|-+$/g, ""); // Trim hyphens from ends
  };

  // Ensure slug is always set, even if missing in initialData
  useEffect(() => {
    if (formData.name && !formData.slug) {
        setFormData(prev => ({ ...prev, slug: generateSlug(prev.name) }));
    }
  }, [formData.name, formData.slug]);

  const editorRef = useRef(null);

  // Initialize editor content once on mount
  useEffect(() => {
    if (editorRef.current) {
        editorRef.current.innerHTML = initialData?.description || "";
    }
  }, []); // Only run once

  // Fetch Services & Locations for Selection
  const { data: servicesRaw = [], isLoading: isLoadingServices } = useQuery({
    queryKey: ["allServicesForPackage"],
    queryFn: () => fetchServices({ isActive: true }) // Fetch all active services
  });

  const { data: locationsRaw = [] } = useQuery({
    queryKey: ["locationsForPackage"],
    queryFn: () => fetchLocations()
  });

  // Safely extract arrays
  const services = useMemo(() => {
    // API response normalization
    const raw = servicesRaw.services || servicesRaw.data?.services || servicesRaw.data || servicesRaw;
    return Array.isArray(raw) ? raw : [];
  }, [servicesRaw]);

  const locations = useMemo(() => {
    const raw = locationsRaw.locations || locationsRaw.data || locationsRaw;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [locationsRaw]);

  const toggleService = (id) => {
    const targetId = findId(id);
    setFormData(prev => {
      const current = prev.services || [];
      const exists = current.some(s => findId(s.serviceId) === targetId);
      if (exists) {
        return { ...prev, services: current.filter(s => findId(s.serviceId) !== targetId) };
      } else {
        return { ...prev, services: [...current, { serviceId: targetId, displayOrder: current.length + 1 }] };
      }
    });
  };

  const toggleLocation = (locName) => {
    const isChanging = (formData.locations?.[0] || "") !== locName;
    
    if (isChanging && formData.services?.length > 0) {
      toast.info("Services cleared because location changed.");
    }

    setFormData(prev => ({
      ...prev,
      locations: locName ? [locName] : [],
      services: isChanging ? [] : (prev.services || [])
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || (typeof res.data === "string" ? res.data : "");
      if (url) {
        setFormData(prev => ({ ...prev, image: url }));
        toast.success("Image uploaded!");
      }
    } catch (err) {
      console.error("Upload failed:", err);
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // Final data sanitization for high reliability (Shotgun Aliasing)
    const cleanSlug = formData.slug?.trim() || "";
    const cleanDesc = formData.description?.replace(/(&nbsp;)+$/g, '').trim() || "";

    const submissionData = {
        ...formData,
        name: formData.name.trim(),
        // Multiple slug aliases
        slug: cleanSlug,
        packageSlug: cleanSlug, 
        p_slug: cleanSlug,
        // Multiple description aliases
        description: cleanDesc,
        shortDescription: cleanDesc,
        fullDescription: cleanDesc,
        // Metadata
        category: "Package",
        isActive: true,
        // Location normalization
        locations: formData.locations,
        location: formData.locations[0] // Singled version just in case
    };

    if (submissionData.pricing?.type === "FIXED") {
        submissionData.pricing.fixedPrice = parseInt(submissionData.pricing.fixedPrice) || 0;
    }
    
    console.group("📦 [PACKAGE SUBMISSION DEBUG]");
    console.log("Full Payload:", submissionData);
    console.log("Slug Check:", submissionData.slug);
    console.groupEnd();

    onSubmit(submissionData);
  };

  return (
    <div className={localStyles.modalBody}>
      <form onSubmit={handleSubmit} className={localStyles.formInside}>
        
        <div className={localStyles.contentGrid}>
          {/* Main Form Fields */}
          <div className={localStyles.mainFields}>
            <div className={localStyles.inputGrid}>
          <div className="gx-input-group">
            <label className="gx-label">PACKAGE NAME *</label>
            <input 
              type="text" 
              className="gx-input"
              placeholder="e.g. Antim Sanskar Package"
              value={formData.name}
              onChange={(e) => {
                const newName = e.target.value;
                setFormData({
                    ...formData, 
                    name: newName,
                    slug: generateSlug(newName) 
                });
              }}
              required
            />
          </div>
          <div className="gx-input-group">
            <label className="gx-label">SLUG (AUTO) *</label>
            <input 
              type="text" 
              className="gx-input"
              value={formData.slug}
              readOnly
              style={{ background: '#f8fafc', cursor: 'not-allowed', color: '#707EAE' }}
            />
          </div>
        </div>

        <div className={localStyles.inputGrid} style={{ marginBottom: "20px" }}>
          <div className="gx-input-group">
            <label className="gx-label">PRICING TYPE *</label>
            <select 
              className="gx-input"
              value={formData.pricing?.type || "FIXED"}
              onChange={(e) => setFormData({...formData, pricing: { ...formData.pricing, type: e.target.value }})}
            >
              <option value="FIXED">FIXED</option>
              <option value="DERIVED">DERIVED</option>
            </select>
          </div>

          {formData.pricing?.type === "FIXED" && (
            <div className="gx-input-group">
              <label className="gx-label">FIXED PRICE (₹) *</label>
              <input 
                type="number" 
                className="gx-input"
                placeholder="e.g. 15000"
                value={formData.pricing?.fixedPrice || ""}
                onChange={(e) => setFormData({...formData, pricing: { ...formData.pricing, fixedPrice: e.target.value }})}
                required
              />
            </div>
          )}

          <div className="gx-input-group">
            <label className="gx-label">DISCOUNT (%)</label>
            <input 
              type="number" 
              className="gx-input"
              placeholder="0"
              value={formData.pricing?.discountPercentage || 0}
              onChange={(e) => setFormData({...formData, pricing: { ...formData.pricing, discountPercentage: parseInt(e.target.value) || 0 }})}
            />
          </div>
        </div>

          <div className="gx-input-group" style={{ marginTop: '20px' }}>
            <label className="gx-label">DESCRIPTION</label>
            <div className={localStyles.rteContainer}>
              <div className={localStyles.rteToolbar}>
                <button type="button" onClick={() => document.execCommand('formatBlock', false, 'h3')} title="Heading"><Type size={16} /></button>
                <button type="button" onClick={() => document.execCommand('bold', false, null)} title="Bold"><Bold size={16} /></button>
                <button type="button" onClick={() => document.execCommand('insertUnorderedList', false, null)} title="Bullet List"><List size={16} /></button>
                <button type="button" onClick={() => document.execCommand('insertOrderedList', false, null)} title="Numbered List"><ListOrdered size={16} /></button>
              </div>
              <div 
                ref={editorRef}
                className={localStyles.rteEditor}
                contentEditable
                onInput={(e) => setFormData({...formData, description: e.currentTarget.innerHTML})}
              />
            </div>
          </div>
        </div>

          {/* Media Section */}
          <div className={localStyles.mediaSection}>
            <label className="gx-label" style={{ marginBottom: '10px', display: 'block' }}>PACKAGE IMAGE</label>
            <div 
              className={localStyles.imageDropzone}
              onClick={() => !formData.image && document.getElementById("packageImageInput").click()}
            >
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : formData.image ? (
                <div style={{ position: "relative", width: "100%", height: "100%" }}>
                  <img src={formData.image} className={localStyles.previewImage} alt="Package" />
                  <div className={localStyles.imageEditOverlay} onClick={() => document.getElementById("packageImageInput").click()}>
                    <Upload size={20} />
                    <span>Change Image</span>
                  </div>
                  <button
                    type="button"
                    className={localStyles.removeImageOverlay}
                    onClick={(e) => {
                      e.stopPropagation();
                      setFormData(prev => ({ ...prev, image: "" }));
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <ImageIcon size={32} />
                  <span>Upload Image</span>
                </>
              )}
              <input 
                id="packageImageInput" 
                type="file" 
                hidden 
                accept="image/*" 
                onChange={handleImageUpload} 
              />
            </div>
          </div>
        </div>

        {/* 2-Column Selection Grid for Services and Locations */}
        <div className={localStyles.selectionGrid}>
          
          {/* Locations Column - Moved First */}
          <div className={localStyles.selectionBox}>
            <label><MapPin size={16} color="#1089CB" /> LOCATION (SINGLE) *</label>
            <select 
              className={localStyles.dropdownSelector}
              onChange={(e) => toggleLocation(e.target.value)}
              value={formData.locations[0] || ""}
              required
            >
              <option value="">Select Location...</option>
              {locations.map(l => (
                <option key={findId(l)} value={l.name}>{l.name}</option>
              ))}
            </select>
            
            <div className={localStyles.chipContainer}>
              {formData.locations.length === 0 ? (
                <span className={localStyles.noItems}>No location mapped</span>
              ) : (
                <div className={localStyles.selectedServiceDisplay}>
                  {formData.locations[0]}
                </div>
              )}
            </div>
          </div>

          {/* Services Column - Filtered by Location */}
          <div className={localStyles.selectionBox}>
            <label><Layers size={16} color="#1089CB" /> SERVICES (MULTIPLE)</label>
            {!formData.locations[0] ? (
              <div className={localStyles.emptyText} style={{ padding: '8px', color: '#707eae', fontSize: '13px' }}>
                Please select a location first...
              </div>
            ) : (
              <>
                <select 
                  className={localStyles.dropdownSelector}
                  onChange={(e) => e.target.value && toggleService(e.target.value)}
                  value=""
                  disabled={isLoadingServices}
                >
                  <option value="">{isLoadingServices ? "Loading services..." : "Add Services..."}</option>
                  {services.filter(s => {
                    const sId = findId(s);
                    // Client-side location filter (Robust & Case-insensitive)
                    const currentLoc = (formData.locations?.[0] || "").toLowerCase().trim();
                    if (!currentLoc) return false;

                    const isAvailableInLoc = Array.isArray(s.locations) && 
                                             s.locations.some(l => {
                                                if (!l) return false;
                                                const lStr = typeof l === 'string' ? l : (l.name || String(l));
                                                return lStr.toLowerCase().trim() === currentLoc;
                                             });
                    
                    return isAvailableInLoc && 
                           !formData.services?.some(curr => findId(curr.serviceId) === sId);
                  }).map(s => (
                    <option key={findId(s)} value={findId(s)}>{s.name}</option>
                  ))}
                </select>
                
                <div className={localStyles.chipContainer}>
                  {formData.services.length === 0 ? (
                    <span className={localStyles.noItems}>No services added</span>
                  ) : (
                    formData.services.map(sItem => {
                      const sItemServiceId = findId(sItem.serviceId);
                      const sObj = services.find(s => findId(s) === sItemServiceId);
                      return (
                        <div key={sItemServiceId} className={localStyles.chip}>
                          {sObj?.name || "Service Item"}
                          <span 
                            className={localStyles.removeChip} 
                            onClick={() => toggleService(sItemServiceId)}
                          >
                            <X size={14} />
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className={localStyles.modalFooter}>
          <button type="button" className="gx-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="gx-btn-primary">
            {isEdit ? "Update Package" : "Create Package"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddPackageModal;
