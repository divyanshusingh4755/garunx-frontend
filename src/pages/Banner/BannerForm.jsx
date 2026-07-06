import React, { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { createBanner, updateBanner } from "../../services/bannerServices";
import { uploadLocationImage } from "../../services/locationServices";
import styles from "./banner.module.css";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "react-hot-toast";

const BannerForm = ({ editData, onClose, onSuccess }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    placement: "HOME_TOP",
    format: "BOTH",
    images: [],
    displayOrder: 1,
    isActive: true,
  });
  const [hoveredIndex, setHoveredIndex] = useState(null);

  useEffect(() => {
    if (editData) {
      setFormData({
        name: editData.name || "",
        placement: editData.placement || "HOME_TOP",
        format: editData.format || "BOTH",
        images: Array.isArray(editData.images) ? [...editData.images] : [],
        displayOrder: editData.displayOrder || 1,
        isActive: editData.isActive !== false,
      });
    }
  }, [editData]);

  const handleImageUpload = async (e, replaceIndex = null) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(replaceIndex !== null ? replaceIndex : true);
    try {
      const res = await uploadLocationImage(file);
      const imageUrl = res.url || res.data?.url;
      if (imageUrl) {
        setFormData((prev) => {
          if (replaceIndex !== null) {
            const newImages = [...prev.images];
            newImages[replaceIndex] = imageUrl;
            return { ...prev, images: newImages };
          }
          return { ...prev, images: [...prev.images, imageUrl] };
        });
      }
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setIsUploading(false);
      // Reset input value to allow uploading the same file again if removed
      e.target.value = "";
    }
  };

  const removeImage = (indexToRemove) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== indexToRemove)
    }));
  };

  const createMutation = useMutation({
    mutationFn: createBanner,
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateBanner(editData._id?.$oid || editData._id, payload),
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (formData.images.length === 0) {
      return toast.error("Please upload at least one image");
    }

    const payload = {
      ...formData,
      displayOrder: Number(formData.displayOrder),
    };

    if (editData) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.field}>
          <label>Banner Name *</label>
          <input
            type="text"
            placeholder="e.g. Homepage Hero Banner"
            value={formData.name}
            onChange={(e) =>
              setFormData({ ...formData, name: e.target.value })
            }
            required
          />
        </div>

        <div className={styles.field}>
          <label>Placement *</label>
          <select
            value={formData.placement}
            onChange={(e) =>
              setFormData({ ...formData, placement: e.target.value })
            }
            required
          >
            <option value="HOME_TOP">Home Top</option>
            <option value="HOME_MIDDLE">Home Middle</option>
            <option value="HOME_BOTTOM">Home Bottom</option>
            <option value="CATEGORY">Category</option>
            <option value="PRODUCT">Product</option>
          </select>
        </div>

        <div className={styles.field}>
          <label>Format *</label>
          <select
            value={formData.format}
            onChange={(e) =>
              setFormData({ ...formData, format: e.target.value })
            }
            required
          >
            <option value="WEB">Web</option>
            <option value="MOBILE">Mobile</option>
            <option value="BOTH">Both</option>
          </select>
        </div>

        <div className={styles.field}>
          <label>Display Order *</label>
          <input
            type="number"
            min="1"
            value={formData.displayOrder}
            onChange={(e) =>
              setFormData({ ...formData, displayOrder: e.target.value })
            }
            required
          />
        </div>

        <div className={styles.field} style={{ gridColumn: "1 / -1" }}>
          <label>Upload Images *</label>
          
          <div style={{ display: "flex", flexWrap: "wrap", gap: "15px", marginTop: "5px", width: "100%", alignItems: "flex-start" }}>
            {formData.images.map((url, i) => (
              <label 
                key={i} 
                style={{ position: "relative", display: "inline-block", cursor: "pointer" }}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <img
                  src={url}
                  alt={`Banner ${i}`}
                  style={{ width: "150px", height: "100px", objectFit: "cover", borderRadius: "8px", border: "1px solid #e0e5f2", boxShadow: "0 2px 5px rgba(0,0,0,0.05)", opacity: isUploading === i ? 0.5 : 1 }}
                />
                <div style={{
                  position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: "8px", opacity: hoveredIndex === i ? 1 : 0, transition: "opacity 0.2s"
                }}>
                  {isUploading === i ? <span style={{color: "white", fontSize: "12px"}}>Uploading...</span> : <>
                    <Upload color="white" size={24} />
                    <span style={{color: "white", fontSize: "12px", marginTop: "4px", fontWeight: "500"}}>Update</span>
                  </>}
                </div>
                <input type="file" style={{ display: "none" }} accept="image/*" onChange={(e) => handleImageUpload(e, i)} disabled={isUploading !== false} />
                
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeImage(i);
                  }}
                  style={{
                    position: "absolute",
                    top: "-8px",
                    right: "-8px",
                    background: "#ee5d50",
                    color: "white",
                    border: "none",
                    borderRadius: "50%",
                    width: "24px",
                    height: "24px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                    boxShadow: "0 2px 4px rgba(238,93,80,0.3)"
                  }}
                >
                  <X size={14} />
                </button>
              </label>
            ))}
            
            <label style={{ 
              flex: formData.images.length > 0 ? "0 0 150px" : "1 1 100%", 
              height: formData.images.length > 0 ? "100px" : "120px", 
              border: "2px dashed #0F88CA", 
              borderRadius: "12px", 
              display: "flex", 
              flexDirection: "column",
              alignItems: "center", 
              justifyContent: "center",
              cursor: isUploading ? "not-allowed" : "pointer",
              background: "#f4f7fe",
              color: "#0F88CA",
              gap: "8px",
              transition: "all 0.3s ease"
            }}>
              {isUploading === true ? <Loader2 size={formData.images.length > 0 ? 24 : 32} className="animate-spin" /> : <Upload size={formData.images.length > 0 ? 24 : 32} />}
              <span style={{ fontSize: formData.images.length > 0 ? "12px" : "14px", fontWeight: "600", textAlign: "center", padding: "0 5px" }}>
                {isUploading === true ? "Uploading..." : formData.images.length > 0 ? "Add More" : "Click or drag to upload image"}
              </span>
              <input type="file" hidden accept="image/*" onChange={(e) => handleImageUpload(e)} disabled={isUploading !== false} />
            </label>
          </div>
        </div>

        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isPending || isUploading !== false}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isPending || isUploading !== false || !formData.name || formData.images.length === 0}
          >
            {isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                {editData ? "Updating..." : "Saving..."}
              </>
            ) : (
              <>{editData ? "Update Banner" : "Save Banner"}</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BannerForm;
