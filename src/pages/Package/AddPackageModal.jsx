import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, Layers, MapPin, Plus } from "lucide-react";
import { fetchServices } from "../../services/serviceServices";
import { fetchLocations } from "../../services/locationServices";
import localStyles from "./package.module.css"; 

const AddPackageModal = ({ onClose, onSubmit, initialData }) => {
  const isEdit = !!initialData;
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    slug: initialData?.slug || "",
    description: initialData?.description || "",
    services: initialData?.services || [],
    locations: initialData?.locations || [],
    pricing: initialData?.pricing || { type: "FIXED" }
  });

  // --- Auto-generate slug from name ---
  useEffect(() => {
    if (!isEdit || !initialData?.slug) {
      const generatedSlug = formData.name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "") // Remove special chars
        .replace(/[\s_-]+/g, "-") // Replace spaces/underscores with hyphens
        .replace(/^-+|-+$/g, ""); // Trim hyphens from ends
      setFormData(prev => ({ ...prev, slug: generatedSlug }));
    }
  }, [formData.name, isEdit, initialData]);

  // Fetch Services & Locations for Selection
  const { data: servicesRaw = [] } = useQuery({
    queryKey: ["servicesForPackage"],
    queryFn: () => fetchServices({})
  });

  const { data: locationsRaw = [] } = useQuery({
    queryKey: ["locationsForPackage"],
    queryFn: () => fetchLocations()
  });

  // Safely extract arrays
  const services = useMemo(() => {
    const raw = servicesRaw.packages || servicesRaw.data || servicesRaw;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [servicesRaw]);

  const locations = useMemo(() => {
    const raw = locationsRaw.locations || locationsRaw.data || locationsRaw;
    return Array.isArray(raw) ? raw : (raw?.data || []);
  }, [locationsRaw]);

  const toggleService = (id) => {
    setFormData(prev => {
      const current = prev.services || [];
      const exists = current.some(s => s.serviceId === id);
      if (exists) {
        return { ...prev, services: current.filter(s => s.serviceId !== id) };
      } else {
        return { ...prev, services: [...current, { serviceId: id, displayOrder: current.length + 1 }] };
      }
    });
  };

  const toggleLocation = (locName) => {
    setFormData(prev => {
      // If location actually changes, clear services to maintain consistency
      const isChanging = prev.locations[0] !== locName;
      if (isChanging && prev.services.length > 0) {
        toast.info("Services cleared because location changed.");
      }

      return {
        ...prev,
        locations: locName ? [locName] : [],
        services: isChanging ? [] : prev.services
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.slug) return;
    onSubmit(formData);
  };

  return (
    <div className={localStyles.modalBody}>
      <form onSubmit={handleSubmit} className={localStyles.formInside}>
        
        <div className={localStyles.inputGrid}>
          <div className="gx-input-group">
            <label className="gx-label">PACKAGE NAME *</label>
            <input 
              type="text" 
              className="gx-input"
              placeholder="e.g. Antim Sanskar Package"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              required
            />
          </div>

          <div className="gx-input-group">
            <label className="gx-label">SLUG *</label>
            <input 
              type="text" 
              className="gx-input"
              placeholder="e.g. antim-sanskar"
              value={formData.slug}
              readOnly
              style={{ background: '#f8fafc', cursor: 'not-allowed' }}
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

          <div className="gx-input-group" style={{ gridColumn: formData.pricing?.type === "FIXED" ? "span 1" : "span 2" }}>
            <label className="gx-label">DESCRIPTION</label>
            <textarea 
              className="gx-textarea"
              placeholder="e.g. All inclusive funeral services"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              rows={1}
            />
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
                <option key={l._id} value={l.name}>{l.name}</option>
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
                >
                  <option value="">Add Services...</option>
                  {services.filter(s => 
                    s.locations?.includes(formData.locations[0]) && 
                    !formData.services.some(curr => curr.serviceId === s._id)
                  ).map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
                
                <div className={localStyles.chipContainer}>
                  {formData.services.length === 0 ? (
                    <span className={localStyles.noItems}>No services added</span>
                  ) : (
                    formData.services.map(sItem => (
                      <div key={sItem.serviceId} className={localStyles.chip}>
                        {services.find(s => s._id === sItem.serviceId)?.name || "Service Item"}
                        <span 
                          className={localStyles.removeChip} 
                          onClick={() => toggleService(sItem.serviceId)}
                        >
                          <X size={14} />
                        </span>
                      </div>
                    ))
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
