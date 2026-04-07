import React, { useState, useEffect } from "react";
import {
  Tag,
  Loader2,
  Info,
  Layers,
  Hash,
  Type,
  Upload,
  X
} from "lucide-react";
import { uploadLocationImage } from "../../services/locationServices";
import { createCategory, updateCategory } from "../../services/categoryServices";
import styles from "./categoryForm.module.css";
import { toast } from "react-hot-toast";

const CategoryForm = ({ editData, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(editData?.image || "");
  const [formData, setFormData] = useState({
    label: editData?.label || "",
    value: editData?.value || "",
    type: editData?.type || "service",
    displayOrder: editData?.displayOrder || 1,
    description: editData?.description || "",
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const finalUrl = res?.data?.url || res?.url || (typeof res?.data === "string" ? res.data : "");
      if (finalUrl) setImageUrl(finalUrl);
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleLabelChange = (e) => {
    const label = e.target.value;
    const updates = { label };
    if (!editData) {
      updates.value = label.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!imageUrl) {
      return toast.error("Please upload a category image first");
    }

    setLoading(true);

    try {
      const payload = {
        label: formData.label,
        value: formData.value,
        type: formData.type,
        description: formData.description,
        image: imageUrl || "",
      };

      if (editData?._id) {
        await updateCategory(editData._id, payload);
      } else {
        await createCategory(payload);
      }
      onSuccess?.();
      onClose?.();
    } catch (error) {
      console.error("Save Category Error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gx-form-container">
      <form onSubmit={handleSubmit}>
        <div className={styles.contentGrid}>
          {/* Main Info */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Tag size={18} /> <span>Category Information</span>
            </div>

            <div className="gx-input-grid">
              <div className="gx-input-group">
                <label className="gx-label">LABEL</label>
                <input
                  className="gx-input"
                  type="text"
                  required
                  placeholder="e.g. Ritual"
                  value={formData.label}
                  onChange={handleLabelChange}
                />
              </div>

              <div className="gx-input-group">
                <label className="gx-label">VALUE (SLUG)</label>
                <input
                  className="gx-input"
                  type="text"
                  required
                  disabled
                  style={{ background: '#f8fafc', cursor: 'not-allowed' }}
                  placeholder="e.g. ritual"
                  value={formData.value}
                />
              </div>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">TYPE</label>
              <select
                required
                className="gx-select"
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              >
                <option value="service">Service</option>
                <option value="product">Product</option>
              </select>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">DESCRIPTION</label>
              <textarea
                className="gx-textarea"
                rows="3"
                placeholder="Enter brief description..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
          </div>

          {/* Media Section */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Info size={18} /> <span>MEDIA</span>
            </div>
            <label className={styles.imageDropzone}>
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : imageUrl ? (
                <div style={{ position: "relative", width: "100%", height: "100%" }}>
                  <img src={imageUrl} className={styles.previewImage} alt="category" />
                  <button
                    type="button"
                    className={styles.removeImageOverlay}
                    onClick={(e) => {
                      e.preventDefault();
                      setImageUrl("");
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={32} />
                  <span>Upload Image</span>
                </>
              )}
              {!imageUrl && <input type="file" hidden onChange={handleImageUpload} accept="image/*" />}
            </label>
          </div>
        </div>

        <div className="gx-form-actions">
          <button type="button" onClick={onClose} className="gx-btn-neutral">
            Cancel
          </button>
          <button
            type="submit"
            className="gx-btn-primary"
            disabled={loading || uploading}
          >
            {loading ? <Loader2 className="gx-spin" size={18} /> : (editData ? "Update Category" : "Create Category")}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CategoryForm;
