import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X, Plus, Trash2, Layout, ChevronRight, Package, Loader2 } from "lucide-react";
import { createService, updateService } from "../../services/serviceServices";
import { fetchComponents } from "../../services/productServices";
import { fetchCategories } from "../../services/categoryServices";
import styles from "./serviceForm.module.css";
import { toast } from "react-hot-toast";

const ServiceForm = ({ initialData, onClose }) => {
  const queryClient = useQueryClient();
  const isEdit = !!initialData;

  // --- Form State ---
  const [formData, setFormData] = useState(() =>
    initialData
      ? {
          ...initialData,
          locations: initialData.locations || [],
          subServices: initialData.subServices || [],
        }
      : {
          name: "",
          category: "",
          shortDescription: "",
          fullDescription: "",
          thumbnailImage: "",
          bannerImage: "",
          locations: [],
          subServices: [],
        },
  );

  // --- UI State ---
  const [newLocation, setNewLocation] = useState("");
  const [activeTab, setActiveTab] = useState("basic"); // "basic", "subservices"

  // --- Fetch Components for Dropdown ---
  const { data: componentsRes = [] } = useQuery({
    queryKey: ["components"],
    queryFn: () => fetchComponents(),
  });

  const componentsList = React.useMemo(() => {
    const res = componentsRes;
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    if (Array.isArray(res?.components)) return res.components;
    if (Array.isArray(res?.data?.components)) return res.data.components;
    return [];
  }, [componentsRes]);

  // --- Fetch Categories for Dropdown ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["serviceCategories"],
    queryFn: () => fetchCategories({ type: "service", isActive: true }),
  });
  const categoriesList = Array.isArray(categoriesRes)
    ? categoriesRes
    : categoriesRes?.categories || categoriesRes?.data || [];

  const mutation = useMutation({
    mutationFn: (data) =>
      isEdit ? updateService(initialData._id?.$oid || initialData._id, data) : createService(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      onClose();
    },
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleAddLocation = (e) => {
    if (e.key === "Enter" && newLocation.trim()) {
      e.preventDefault();
      if (!formData.locations.includes(newLocation.trim())) {
        setFormData((prev) => ({
          ...prev,
          locations: [...prev.locations, newLocation.trim()],
        }));
      }
      setNewLocation("");
    }
  };

  const removeLocation = (loc) => {
    setFormData((prev) => ({
      ...prev,
      locations: prev.locations.filter((l) => l !== loc),
    }));
  };

  // --- Sub-Service Handlers ---
  const handleSubServiceChange = (index, field, value) => {
    const updatedSubServices = [...formData.subServices];
    updatedSubServices[index] = { ...updatedSubServices[index], [field]: value };

    if (field === "name") {
      updatedSubServices[index].slug = value
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
    }

    setFormData((prev) => ({ ...prev, subServices: updatedSubServices }));
  };

  const addSubService = () => {
    setFormData((prev) => ({
      ...prev,
      subServices: [
        ...prev.subServices,
        {
          name: "",
          slug: "",
          description: "",
          displayOrder: prev.subServices.length,
          productIds: [],
        },
      ],
    }));
  };

  const removeSubService = (index) => {
    setFormData((prev) => ({
      ...prev,
      subServices: prev.subServices.filter((_, i) => i !== index),
    }));
  };

  const handleComponentToggle = (ssIndex, componentId) => {
    const updatedSubServices = [...formData.subServices];
    const currentComponentIds = updatedSubServices[ssIndex].componentIds || [];

    if (currentComponentIds.includes(componentId)) {
      updatedSubServices[ssIndex].componentIds = currentComponentIds.filter(
        (id) => id !== componentId,
      );
    } else {
      updatedSubServices[ssIndex].componentIds = [...currentComponentIds, componentId];
    }

    setFormData((prev) => ({ ...prev, subServices: updatedSubServices }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.category || !formData.thumbnailImage) {
      toast.error("Please fill required fields (Name, Category, Thumbnail)");
      return;
    }

    // Construct payload as per requested structure
    const payload = {
      name: formData.name,
      locations: formData.locations,
      category: formData.category,
      shortDescription: formData.shortDescription,
      fullDescription: formData.fullDescription,
      thumbnailImage: formData.thumbnailImage,
      bannerImage: formData.bannerImage || "",
    };

    mutation.mutate(payload);
  };

  return (
    <div className="gx-form-container">
      <div className={styles.tabHeader}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === "basic" ? styles.activeTab : ""}`}
          onClick={() => setActiveTab("basic")}
        >
          <Layout size={18} /> BASIC INFORMATION
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === "subservices" ? styles.activeTab : ""}`}
          onClick={() => setActiveTab("subservices")}
        >
          <Package size={18} /> SUB-SERVICES
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        {activeTab === "basic" ? (
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Layout size={18} /> <span>Basic Details</span>
            </div>

            <div className="gx-input-grid">
              <div className="gx-input-group">
                <label className="gx-label">SERVICE NAME *</label>
                <input
                  className="gx-input"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. CCTV Security"
                  required
                />
              </div>

              <div className="gx-input-group">
                <label className="gx-label">CATEGORY *</label>
                <select
                  className="gx-select"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Category</option>
                  {categoriesList.map((cat, i) => (
                    <option key={cat._id || i} value={cat.name || cat.label}>
                      {cat.name || cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">SHORT DESCRIPTION * (MAX 200 CHARS)</label>
              <textarea
                className="gx-textarea"
                name="shortDescription"
                value={formData.shortDescription}
                onChange={handleChange}
                maxLength={200}
                placeholder="A brief overview of the service..."
                required
              />
            </div>

            <div className="gx-input-group">
              <label className="gx-label">FULL DESCRIPTION *</label>
              <textarea
                className="gx-textarea"
                name="fullDescription"
                value={formData.fullDescription}
                onChange={handleChange}
                rows={5}
                placeholder="Detailed explanation of the service..."
                required
              />
            </div>

            <div className="gx-input-grid">
              <div className="gx-input-group">
                <label className="gx-label">THUMBNAIL IMAGE URL *</label>
                <input
                  className="gx-input"
                  type="text"
                  name="thumbnailImage"
                  value={formData.thumbnailImage}
                  onChange={handleChange}
                  placeholder="https://example.com/thumb.jpg"
                  required
                />
              </div>

              <div className="gx-input-group">
                <label className="gx-label">BANNER IMAGE URL</label>
                <input
                  className="gx-input"
                  type="text"
                  name="bannerImage"
                  value={formData.bannerImage}
                  onChange={handleChange}
                  placeholder="https://example.com/banner.jpg"
                />
              </div>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">SERVICE LOCATIONS (PRESS ENTER TO ADD)</label>
              <div className={styles.locationInputContainer}>
                <input
                  className="gx-input"
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  onKeyDown={handleAddLocation}
                  placeholder="e.g. Delhi, Mumbai..."
                />
                <div className={styles.locationBadges}>
                  {formData.locations.map((loc, idx) => (
                    <span key={idx} className={styles.badge}>
                      {loc} <X size={14} onClick={() => removeLocation(loc)} />
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.checkboxGroup}>
              <input
                type="checkbox"
                id="isActive"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
              />
              <label
                className="gx-label"
                htmlFor="isActive"
                style={{ marginLeft: "8px", cursor: "pointer" }}
              >
                SERVICE IS ACTIVE
              </label>
            </div>
          </div>
        ) : (
          <div className="gx-form-container">
            <div className={styles.subServiceList}>
              {formData.subServices.map((ss, index) => (
                <div key={index} className="gx-form-card" style={{ marginBottom: "20px" }}>
                  <div className="gx-section-header" style={{ justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <Package size={18} /> <span>Sub-Service #{index + 1}</span>
                    </div>
                    {formData.subServices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSubService(index)}
                        className={styles.removeBtn}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  <div className="gx-input-grid">
                    <div className="gx-input-group">
                      <label className="gx-label">NAME *</label>
                      <input
                        className="gx-input"
                        type="text"
                        value={ss.name}
                        onChange={(e) => handleSubServiceChange(index, "name", e.target.value)}
                        placeholder="Sub-service name"
                        required
                      />
                    </div>
                    <div className="gx-input-group">
                      <label className="gx-label">SLUG (AUTO)</label>
                      <input
                        className="gx-input"
                        type="text"
                        value={ss.slug}
                        readOnly
                        placeholder="slug-will-auto-generate"
                        style={{ backgroundColor: "#f4f7fe", cursor: "not-allowed" }}
                      />
                    </div>
                  </div>

                  <div className="gx-input-group">
                    <label className="gx-label">DESCRIPTION</label>
                    <textarea
                      className="gx-textarea"
                      value={ss.description}
                      onChange={(e) => handleSubServiceChange(index, "description", e.target.value)}
                      placeholder="Description of sub-service"
                    />
                  </div>

                  <div className="gx-input-group">
                    <label className="gx-label">
                      <Package size={16} /> ASSOCIATED COMPONENTS
                    </label>
                    <div className={styles.productSelection}>
                      {componentsList.map((component) => (
                        <div
                          key={component._id}
                          className={`${styles.productItem} ${ss.componentIds?.includes(component._id) ? styles.selectedProduct : ""}`}
                          onClick={() => handleComponentToggle(index, component._id)}
                        >
                          <span style={{ fontSize: "13px" }}>{component.name}</span>
                          {ss.componentIds?.includes(component._id) && <ChevronRight size={14} />}
                        </div>
                      ))}
                      {componentsList.length === 0 && (
                        <div className={styles.noProducts}>
                          No components found. Add components first.
                          <br />
                          <br />
                          <small style={{ color: "red", wordBreak: "break-all" }}>
                            DEBUG: {JSON.stringify(componentsRes)}
                          </small>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addSubService}
              className="gx-btn-neutral"
              style={{ width: "100%", justifyContent: "center" }}
            >
              <Plus size={18} /> Add Sub-Service
            </button>
          </div>
        )}

        <div className="gx-form-actions">
          <button type="button" className="gx-btn-neutral" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="gx-btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="gx-spin" size={18} />
            ) : isEdit ? (
              "Update Service"
            ) : (
              "Create Service"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ServiceForm;
