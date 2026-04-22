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
  X,
  ChevronRight,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { uploadLocationImage } from "../../services/locationServices";
import { createProduct, updateProduct, removeProductVariant, addProductVariant } from "../../services/productServices";
import { fetchLocations } from "../../services/locationServices";
import { fetchCategories } from "../../services/categoryServices";
import styles from "./productForm.module.css";
import { toast } from "react-hot-toast";
import RichTextEditor from "../../components/UI/RichTextEditor";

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
    queryFn: () => fetchCategories({ type: "product", isActive: true }),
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

  const handleRemoveVariant = async (index, variant) => {
    const variantId = variant._id?.$oid || variant._id;
    const productId = editData?._id?.$oid || editData?._id;

    if (variantId && productId) {
      if (!window.confirm("Are you sure you want to permanently delete this variant?")) {
        return;
      }
      try {
        await removeProductVariant(productId, variantId);
        const newVariants = formData.variants.filter((_, i) => i !== index);
        setFormData({ ...formData, variants: newVariants });
      } catch (err) {
        console.error("Failed to delete variant:", err);
      }
    } else {
      const newVariants = formData.variants.filter((_, i) => i !== index);
      setFormData({ ...formData, variants: newVariants });
    }
  };

  const handleSaveNewVariant = async (index, variant) => {
    const productId = editData?._id?.$oid || editData?._id;
    if (!productId) return;

    if (!variant.location || !variant.price || !variant.tier) {
      return toast.error("Location, Tier and Price are required!");
    }

    setLoading(true);
    try {
      const payload = {
        location: variant.location.toLowerCase(),
        tier: variant.tier.toLowerCase(),
        price: Number(variant.price),
        ...(variant.description && { description: variant.description }),
      };
      const res = await addProductVariant(productId, payload);
      
      // Update the variant in the local state with the returned _id
      const newVariant = res.data || res.variant || res;
      const newVariants = [...formData.variants];
      newVariants[index] = newVariant;
      setFormData({ ...formData, variants: newVariants });
    } catch (err) {
      console.error("Failed to add variant:", err);
    } finally {
      setLoading(false);
    }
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
          ...(v._id && { _id: v._id }),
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
              <RichTextEditor
                value={formData.description}
                onChange={(html) => setFormData({ ...formData, description: html })}
                placeholder="Product detailed description..."
              />
            </div>

            <div className="gx-input-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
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
          </div>

          {/* Right: Media */}
          <div className="gx-form-card">
            <div className="gx-section-header">
              <Info size={18} /> <span>MEDIA</span>
            </div>
            <div className={styles.imageDropzone} onClick={() => !imageUrl && document.getElementById("prodImageInput").click()}>
              {uploading ? (
                <Loader2 className="gx-spin" />
              ) : imageUrl ? (
                <div style={{ position: "relative", width: "100%", height: "100%" }}>
                  <img
                    src={imageUrl}
                    className={styles.previewImage}
                    alt="product"
                  />
                  <div className={styles.imageEditOverlay}>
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
                  <input id="prodImageInput" type="file" hidden onChange={handleImageUpload} accept="image/*" />
                </div>
              ) : (
                <>
                  <Upload />
                  <span>Upload Image</span>
                </>
              )}
              {!imageUrl && <input id="prodImageInput" type="file" hidden onChange={handleImageUpload} accept="image/*" />}
            </div>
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
                    { location: "", tier: "", price: "", description: "" },
                  ],
                })
              }
              className="gx-btn-neutral"
              style={{ padding: '8px 14px', fontSize: '12px' }}
            >
              Add Variant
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
                  <div className={`gx-input-group ${styles.variantDescriptionFull}`}>
                    <label className="gx-label">DESCRIPTION</label>
                    <input
                      className="gx-input"
                      type="text"
                      placeholder="Variant description..."
                      value={variant.description || ""}
                      onChange={(e) =>
                        handleVariantChange(index, "description", e.target.value)
                      }
                    />
                  </div>
                </div>
                <div className={styles.variantActions}>
                  {editData?._id && !variant._id && (
                    <button
                      type="button"
                      onClick={() => handleSaveNewVariant(index, variant)}
                      className={styles.saveVariantBtn}
                      title="Save Variant"
                      disabled={loading}
                    >
                      {loading ? <Loader2 size={18} className="gx-spin" /> : <ChevronRight size={18} />}
                    </button>
                  )}
                  {formData.variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(index, variant)}
                      className={styles.removeBtn}
                      title="Delete Variant"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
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
