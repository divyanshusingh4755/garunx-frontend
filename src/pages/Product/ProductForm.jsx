import React, { useState, useMemo } from "react";
import {
  Package,
  Upload,
  Loader2,
  Plus,
  Trash2,
  Info,
  MapPin,
  Layers,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { uploadLocationImage } from "../../services/locationServices";
import { createProduct, updateProduct } from "../../services/productServices";
import { fetchLocations } from "../../services/locationServices";
import { fetchCategories } from "../../services/categoryServices";
import styles from "./productForm.module.css";
import { toast } from "react-hot-toast";

const ProductForm = ({ editData, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(editData?.imageUrl || "");

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    categoryName: editData?.categoryName || "",
    description: editData?.description || "",
    isRemovable:
      editData?.isRemovable !== undefined ? editData.isRemovable : true,
    variants: editData?.variants || [
      { location: "", tier: "", price: "", description: "" },
    ],
  });

  // --- 📡 FETCH CATEGORIES (Product Type) ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["productCategories"],
    queryFn: () => fetchCategories({ type: "product" }),
  });

  const categoriesList = useMemo(() => {
    if (!categoriesRes) return [];
    if (Array.isArray(categoriesRes)) return categoriesRes;
    return categoriesRes.categories || categoriesRes.data || [];
  }, [categoriesRes]);

  // --- 📡 FETCH LOCATIONS ---
  const { data: locationsRes = [], isLoading: locLoading } = useQuery({
    queryKey: ["allLocations"],
    queryFn: () => fetchLocations(), // Fetching from your service
  });

  // Safely extract locations array (handling different response formats)
  const locationsList = Array.isArray(locationsRes)
    ? locationsRes
    : locationsRes?.data || [];

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const finalUrl =
        res?.data?.url ||
        res?.url ||
        (typeof res?.data === "string" ? res.data : "");
      if (finalUrl) setImageUrl(finalUrl);
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleVariantChange = (index, field, value) => {
    const newVariants = [...formData.variants];
    newVariants[index][field] =
      field === "price" ? (value === "" ? "" : Number(value)) : value;
    setFormData({ ...formData, variants: newVariants });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!imageUrl) {
      return toast.error("Please upload a product image first");
    }

    setLoading(true);

    try {
      const payload = {
        name: formData.name,
        categoryName: formData.categoryName,
        description: formData.description,
        isRemovable: formData.isRemovable,
        variants: formData.variants.map((v) => ({
          location: v.location.toLowerCase(),
          tier: v.tier.toLowerCase(),
          price: Number(v.price),
          ...(v.description && { description: v.description }),
        })),
        ...(imageUrl && { imageUrl: imageUrl }),
      };

      if (editData?._id) {
        await updateProduct(editData._id?.$oid || editData._id, payload);
      } else {
        await createProduct(payload);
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
              <Package size={18} /> <span>Product Details</span>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">PRODUCT NAME</label>
              <input
                className="gx-input"
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>

            <div className="gx-input-group">
              <label className="gx-label">CATEGORY</label>
              <select
                required
                className="gx-select"
                value={formData.categoryName}
                onChange={(e) =>
                  setFormData({ ...formData, categoryName: e.target.value })
                }
              >
                <option value="">Select Category</option>
                {categoriesList.map((cat, idx) => (
                  <option key={cat._id || idx} value={cat.label.toLowerCase()}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">DESCRIPTION</label>
              <textarea
                className="gx-textarea"
                rows="3"
                required
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </div>
          </div>

          {/* Right: Media */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Info size={18} /> <span>MEDIA</span>
            </div>
            <label className={styles.imageDropzone}>
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : imageUrl ? (
                <img
                  src={imageUrl}
                  className={styles.previewImage}
                  alt="product"
                />
              ) : (
                <Upload />
              )}
              <input type="file" hidden onChange={handleImageUpload} />
            </label>
          </div>
        </div>

        {/* Variants Section with Location Dropdown */}
        <div className="gx-form-card">
          <div className={styles.variantsHeader}>
            <div className="gx-section-header" style={{ marginBottom: 0, borderBottom: 'none' }}>
              <Layers size={18} /> <span>LOCATION PRICING</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({
                  ...formData,
                  variants: [
                    ...formData.variants,
                    { location: "", tier: "", price: "" },
                  ],
                })
              }
              className="gx-btn-neutral"
              style={{ padding: '8px 14px', fontSize: '12px' }}
            >
              <Plus size={16} /> Add Variant
            </button>
          </div>

          <div className={styles.variantsList}>
            {formData.variants.map((variant, index) => (
              <div key={index} className={styles.variantRow}>
                <div className={styles.variantInputs}>
                  <div className="gx-input-group">
                    <label className="gx-label">LOCATION</label>
                    <select
                      className="gx-select"
                      value={variant.location}
                      onChange={(e) =>
                        handleVariantChange(index, "location", e.target.value)
                      }
                      required
                    >
                      <option value="">Select City</option>
                      {locationsList.map((loc, i) => {
                        const locName =
                          typeof loc === "object"
                            ? loc.name || loc.cityName || loc.location
                            : loc;
                        return locName ? (
                          <option key={i} value={locName.toLowerCase()}>
                            {locName}
                          </option>
                        ) : null;
                      })}
                    </select>
                  </div>

                  <div className="gx-input-group">
                    <label className="gx-label">TIER</label>
                    <select
                      className="gx-select"
                      value={variant.tier}
                      onChange={(e) =>
                        handleVariantChange(index, "tier", e.target.value)
                      }
                      required
                    >
                      <option value="">Select Tier</option>
                      <option value="basic">Basic</option>
                      <option value="medium">Medium</option>
                      <option value="advance">Advance</option>
                    </select>
                  </div>
                  <div className="gx-input-group">
                    <label className="gx-label">PRICE</label>
                    <input
                      className="gx-input"
                      type="number"
                      placeholder="0"
                      value={variant.price}
                      onChange={(e) =>
                        handleVariantChange(index, "price", e.target.value)
                      }
                      required
                    />
                  </div>
                </div>
                {formData.variants.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        variants: formData.variants.filter(
                          (_, i) => i !== index,
                        ),
                      })
                    }
                    className={styles.removeBtn}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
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
            {loading ? <Loader2 className="gx-spin" /> : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProductForm;
