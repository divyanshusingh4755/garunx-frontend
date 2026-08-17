import React, { useState, useMemo } from "react";
import {
  Package,
  Upload,
  Loader2,
  Info,
  Layers,
  X,
  Plus,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { uploadLocationImage } from "../../services/locationServices";
import { createComponent, updateComponent, createComponentItem } from "../../services/productServices";
import { fetchCategories } from "../../services/categoryServices";
import { fetchItems } from "../../services/itemServices";
import styles from "./productForm.module.css";
import { toast } from "react-hot-toast";
import RichTextEditor from "../../components/UI/RichTextEditor";

const ComponentForm = ({ editData, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(editData?.imageUrl || "");

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    categoryId: editData?.categoryId || "",
    description: editData?.description || "",
    isRemovable: editData?.isRemovable !== undefined ? editData.isRemovable : true,
    isBundled: editData?.isBundled !== undefined ? editData.isBundled : false,
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
    items: editData?.items || [],
  });

  // --- 📡 FETCH CATEGORIES ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["productCategories"],
    queryFn: () => fetchCategories({ isActive: true }),
  });

  // --- 📡 FETCH ITEMS ---
  const { data: itemsRes } = useQuery({
    queryKey: ["componentItems"],
    queryFn: () => fetchItems(),
  });

  const categoriesList = useMemo(() => {
    if (!categoriesRes) return [];
    if (Array.isArray(categoriesRes)) return categoriesRes;
    if (Array.isArray(categoriesRes?.data?.data)) return categoriesRes.data.data;
    if (Array.isArray(categoriesRes?.data?.categories)) return categoriesRes.data.categories;
    if (Array.isArray(categoriesRes?.categories)) return categoriesRes.categories;
    if (Array.isArray(categoriesRes?.data)) return categoriesRes.data;
    return [];
  }, [categoriesRes]);

  const itemsList = useMemo(() => {
    if (!itemsRes) return [];
    if (Array.isArray(itemsRes)) return itemsRes;
    if (Array.isArray(itemsRes?.data)) return itemsRes.data;
    if (Array.isArray(itemsRes?.data?.data)) return itemsRes.data.data;
    return [];
  }, [itemsRes]);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const finalUrl = res?.data?.url || res?.url || (typeof res?.data === "string" ? res.data : "");
      if (finalUrl) setImageUrl(finalUrl);
    } catch (err) {
      console.error(err);
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!imageUrl) {
      return toast.error("Please upload a component image first");
    }

    setLoading(true);

    try {
      const payload = {
        name: formData.name,
        categoryId: formData.categoryId,
        description: formData.description,
        isRemovable: formData.isRemovable,
        isBundled: formData.isBundled,
        isActive: formData.isActive,
        imageUrl: imageUrl,
      };

      if (formData.isBundled) {
        payload.items = formData.items;
      }

      let finalComponentId = editData?._id?.$oid || editData?._id;

      if (editData?._id) {
        await updateComponent(finalComponentId, payload);
      } else {
        const response = await createComponent(payload);
        finalComponentId = response?.data?._id || response?._id;
      }

      onSuccess?.();
      onClose?.();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gx-form-container">
      <form onSubmit={handleSubmit}>
        <div className={styles.contentGrid}>
          {/* Left: Info */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Layers size={18} /> <span>Component Details</span>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">COMPONENT NAME</label>
              <input
                className="gx-input"
                type="text"
                required
                placeholder="e.g. Coffin Setup"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="gx-input-group">
              <label className="gx-label">CATEGORY</label>
              <select
                required
                className="gx-select"
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
              >
                <option value="">Select Category</option>
                {categoriesList.map((cat, idx) => (
                  <option key={cat._id || idx} value={cat._id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">DESCRIPTION</label>
              <RichTextEditor
                value={formData.description}
                onChange={(html) => setFormData({ ...formData, description: html })}
                placeholder="Component detailed description..."
              />
            </div>

            <div style={{ display: 'flex', gap: '30px', marginTop: '15px' }}>
              <div className="gx-input-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="isRemovable"
                  checked={formData.isRemovable}
                  onChange={(e) => setFormData({ ...formData, isRemovable: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="isRemovable" className="gx-label" style={{ marginBottom: 0, cursor: 'pointer' }}>
                  IS REMOVABLE
                </label>
              </div>

              <div className="gx-input-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="isBundled"
                  checked={formData.isBundled}
                  onChange={(e) => setFormData({ ...formData, isBundled: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="isBundled" className="gx-label" style={{ marginBottom: 0, cursor: 'pointer' }}>
                  IS BUNDLED
                </label>
              </div>
            </div>

            {formData.isBundled && (
              <div className="gx-input-group" style={{ marginTop: '20px' }}>
                <label className="gx-label">BUNDLED ITEMS</label>
                <div style={{ 
                  display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '150px', 
                  overflowY: 'auto', padding: '10px', border: '1px solid #ddd', borderRadius: '8px',
                  background: '#fcfcfc'
                }}>
                  {itemsList.length === 0 ? (
                    <span style={{ fontSize: '13px', color: '#888' }}>No items available</span>
                  ) : itemsList.map(item => {
                    const isChecked = (formData.items || []).includes(item._id);
                    return (
                      <label key={item._id} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '14px', color: '#333', padding: '4px 0' }}>
                        <input 
                          type="checkbox" 
                          checked={isChecked} 
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({ ...formData, items: [...(formData.items || []), item._id] });
                            } else {
                              setFormData({ ...formData, items: (formData.items || []).filter(id => id !== item._id) });
                            }
                          }}
                          style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                        <span>{item.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          
          {/* Right: Media */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Info size={18} /> <span>MEDIA</span>
            </div>
            <div className={styles.imageDropzone} onClick={() => !imageUrl && document.getElementById("compImageInput").click()}>
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : imageUrl ? (
                <div style={{ position: "relative", width: "100%", height: "100%" }}>
                  <img src={imageUrl} className={styles.previewImage} alt="component" />
                  <div className={styles.imageEditOverlay} onClick={() => document.getElementById("compImageInput").click()}>
                    <Upload size={20} />
                    <span>Change Image</span>
                  </div>
                  <button
                    type="button"
                    className={styles.removeImageOverlay}
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageUrl("");
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className={styles.uploadPlaceholder}>
                  <Upload size={32} />
                  <span>Upload Component Image</span>
                </div>
              )}
              <input id="compImageInput" type="file" hidden onChange={handleImageUpload} accept="image/*" />
            </div>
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
            {loading ? <Loader2 className="gx-spin" /> : editData ? "Update Component" : "Create Component"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ComponentForm;
