import React, { useState } from "react";
import { Tag, Loader2, Info, Layers, Hash, Type, Upload, X } from "lucide-react";
import { uploadLocationImage } from "../../services/locationServices";
import { createCategory, updateCategory } from "../../services/categoryServices";
import styles from "./categoryForm.module.css";
import { toast } from "react-hot-toast";
import RichTextEditor from "../../components/UI/RichTextEditor";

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
      const finalUrl =
        res?.data?.url || res?.url || (typeof res?.data === "string" ? res.data : "");
      if (finalUrl) setImageUrl(finalUrl);
    } catch (err) {
      console.error("Image upload failed:", err);
    } finally {
      setUploading(false);
    }
  };

  const handleLabelChange = (e) => {
    const label = e.target.value;
    const value = label
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
    setFormData((prev) => ({
      ...prev,
      label,
      value,
    }));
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
        displayOrder: Number(formData.displayOrder) || 1,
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
    <div className="gx-form-container" data-compact-form="category">
      <form onSubmit={handleSubmit}>
        <div className={styles.contentGrid} data-media-grid>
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
                  style={{ background: "#f8fafc", cursor: "not-allowed" }}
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
              <RichTextEditor
                value={formData.description}
                onChange={(html) => setFormData({ ...formData, description: html })}
                placeholder="Category description..."
              />
            </div>
          </div>

          {/* Media Section */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Info size={18} /> <span>MEDIA</span>
            </div>
            <div
              className={styles.imageDropzone}
              data-form-dropzone
              onClick={() => !imageUrl && document.getElementById("catImageInput").click()}
            >
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : imageUrl ? (
                <div style={{ position: "relative", width: "100%", height: "100%" }}>
                  <img src={imageUrl} className={styles.previewImage} alt="category" />
                  <div className={styles.imageEditOverlay}>
                    <Upload size={20} />
                    <span>Change Image</span>
                  </div>
                  <button
                    type="button"
                    className={styles.removeImageOverlay}
                    onClick={(e) => {
                      e.stopPropagation(); // Prevent opening file picker
                      setImageUrl("");
                    }}
                  >
                    <X size={16} />
                  </button>
                  <input
                    id="catImageInput"
                    type="file"
                    hidden
                    onChange={handleImageUpload}
                    accept="image/*"
                  />
                </div>
              ) : (
                <>
                  <Upload size={32} />
                  <span>Upload Image</span>
                </>
              )}
              {!imageUrl && (
                <input
                  id="catImageInput"
                  type="file"
                  hidden
                  onChange={handleImageUpload}
                  accept="image/*"
                />
              )}
            </div>
          </div>
        </div>

        <div className="gx-form-actions">
          <button type="button" onClick={onClose} className="gx-btn-neutral">
            Cancel
          </button>
          <button type="submit" className="gx-btn-primary" disabled={loading || uploading}>
            {loading ? (
              <Loader2 className="gx-spin" size={18} />
            ) : editData ? (
              "Update Category"
            ) : (
              "Create Category"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CategoryForm;
