import { usePermission } from "../../hooks/usePermission";
import React, { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createBanner, updateBanner } from "../../services/bannerServices";
import { uploadLocationImage } from "../../services/locationServices";
import { fetchServices } from "../../services/serviceServices";
import { fetchPackages } from "../../services/packageServices";
import styles from "./banner.module.css";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "react-hot-toast";

const BannerForm = ({ editData, existingData = [], onClose, onSuccess }) => {
  const { canAccess } = usePermission();
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    buttonText: "",
    placement: "HOME_TOP",
    format: "WEB",
    image: "",
    displayOrder: "",
    redirectType: "SERVICE",
    redirectRefId: "",
    isActive: true,
  });
  const [hoveredIndex, setHoveredIndex] = useState(null);

  // Queries for dropdowns
  const { data: servicesRes } = useQuery({
    queryKey: ["servicesForBanner"],
    queryFn: () => fetchServices({}),
    enabled: formData.redirectType === "SERVICE",
  });
  const servicesList = Array.isArray(servicesRes?.data)
    ? servicesRes.data
    : Array.isArray(servicesRes?.services)
      ? servicesRes.services
      : Array.isArray(servicesRes)
        ? servicesRes
        : [];

  const { data: packagesRes } = useQuery({
    queryKey: ["packagesForBanner"],
    queryFn: () => fetchPackages({}),
    enabled: formData.redirectType === "PACKAGE",
  });
  const packagesList = Array.isArray(packagesRes?.data)
    ? packagesRes.data
    : Array.isArray(packagesRes?.packages)
      ? packagesRes.packages
      : Array.isArray(packagesRes)
        ? packagesRes
        : [];

  useEffect(() => {
    if (editData) {
      setFormData({
        name: editData.name || "",
        description: editData.description || "",
        buttonText: editData.buttonText || "",
        placement: editData.placement || "HOME_TOP",
        format: editData.format || "WEB",
        image: editData.image || (Array.isArray(editData.images) ? editData.images[0] : ""),
        displayOrder: editData.displayOrder || "",
        redirectType: editData.redirect?.type || "SERVICE",
        redirectRefId: editData.redirect?.refId || "",
        isActive: editData.isActive !== false,
      });
    }
  }, [editData]);

  const handleImageUpload = async (e) => {
    if (!canAccess(editData?._id ? "banner.update" : "banner.create")) return;
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const imageUrl = res.url || res.data?.url;
      if (imageUrl) {
        setFormData((prev) => ({ ...prev, image: imageUrl }));
      }
    } catch (err) {
      console.error("Upload failed", err);
      toast.error("Image upload failed");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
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
    if (!canAccess(editData?._id ? "banner.update" : "banner.create")) return;

    if (!formData.image) {
      return toast.error("Please upload an image");
    }

    if (!formData.displayOrder) {
      return toast.error("Display order is required");
    }

    if (!formData.redirectRefId) {
      return toast.error("Please select a target for the redirect");
    }

    const orderNum = Number(formData.displayOrder);
    if (isNaN(orderNum) || orderNum < 1) {
      return toast.error("Display order must be a valid number");
    }

    const isDuplicate = existingData?.some(
      (item) => item.displayOrder === orderNum && item._id !== editData?._id,
    );

    if (isDuplicate) {
      return toast.error(`Display order ${orderNum} is already assigned to another banner.`);
    }

    const payload = {
      ...formData,
      displayOrder: orderNum,
      redirect: {
        type: formData.redirectType,
        refId: formData.redirectRefId,
      },
    };

    delete payload.redirectType;
    delete payload.redirectRefId;

    if (editData) {
      delete payload.isActive;
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className={styles.formContainer} data-compact-form>
      <form onSubmit={handleSubmit} className={styles.formGrid} data-form-grid>
        <div className={styles.field} data-form-field>
          <label>Banner Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
        </div>

        <div className={styles.field} data-form-field>
          <label>Description</label>
          <input
            type="text"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          />
        </div>

        <div className={styles.field} data-form-field>
          <label>Button Text</label>
          <input
            type="text"
            value={formData.buttonText}
            onChange={(e) => setFormData({ ...formData, buttonText: e.target.value })}
          />
        </div>

        <div className={styles.field} data-form-field>
          <label>Placement *</label>
          <select
            value={formData.placement}
            onChange={(e) => setFormData({ ...formData, placement: e.target.value })}
            required
          >
            <option value="HOME_TOP">Home Top</option>
            <option value="HOME_MIDDLE">Home Middle</option>
            <option value="HOME_BOTTOM">Home Bottom</option>
            <option value="CATEGORY">Category</option>
            <option value="PRODUCT">Product</option>
          </select>
        </div>

        <div className={styles.field} data-form-field>
          <label>Format *</label>
          <select
            value={formData.format}
            onChange={(e) => setFormData({ ...formData, format: e.target.value })}
            required
          >
            <option value="WEB">Web</option>
            <option value="MOBILE">Mobile</option>
          </select>
        </div>

        <div className={styles.field} data-form-field>
          <label>Redirect Type *</label>
          <select
            value={formData.redirectType}
            onChange={(e) =>
              setFormData({ ...formData, redirectType: e.target.value, redirectRefId: "" })
            }
            required
          >
            <option value="SERVICE">Service</option>
            <option value="PACKAGE">Package</option>
          </select>
        </div>

        <div className={styles.field} data-form-field>
          <label>Redirect Target *</label>
          <select
            value={formData.redirectRefId}
            onChange={(e) => setFormData({ ...formData, redirectRefId: e.target.value })}
            required
          >
            <option value="">
              Select {formData.redirectType === "SERVICE" ? "Service" : "Package"}
            </option>
            {formData.redirectType === "SERVICE" &&
              servicesList.map((s) => (
                <option key={s._id || s.id} value={s._id || s.id}>
                  {s.name}
                </option>
              ))}
            {formData.redirectType === "PACKAGE" &&
              packagesList.map((p) => (
                <option key={p._id || p.id} value={p._id || p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </div>

        <div className={styles.field} data-form-field>
          <label>Display Order *</label>
          <input
            type="number"
            min="1"
            value={formData.displayOrder}
            onChange={(e) => setFormData({ ...formData, displayOrder: e.target.value })}
            required
          />
        </div>

        <div className={styles.field} data-form-field style={{ gridColumn: "1 / -1" }}>
          <label>Upload Image *</label>

          <div
            data-banner-media
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "15px",
              marginTop: "5px",
              width: "100%",
              alignItems: "flex-start",
            }}
          >
            {formData.image ? (
              <label
                style={{ position: "relative", display: "inline-block", cursor: "pointer" }}
                onMouseEnter={() => setHoveredIndex(0)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <img
                  src={formData.image}
                  alt="Banner"
                  style={{
                    width: "150px",
                    height: "100px",
                    objectFit: "cover",
                    borderRadius: "8px",
                    border: "1px solid #e0e5f2",
                    boxShadow: "0 2px 5px rgba(0,0,0,0.05)",
                    opacity: isUploading ? 0.5 : 1,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.6)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "8px",
                    opacity: hoveredIndex === 0 ? 1 : 0,
                    transition: "opacity 0.2s",
                  }}
                >
                  {isUploading ? (
                    <span style={{ color: "white", fontSize: "12px" }}>Uploading...</span>
                  ) : (
                    <>
                      <Upload color="white" size={24} />
                      <span
                        style={{
                          color: "white",
                          fontSize: "12px",
                          marginTop: "4px",
                          fontWeight: "500",
                        }}
                      >
                        Update
                      </span>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  style={{ display: "none" }}
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setFormData({ ...formData, image: "" });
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
                    boxShadow: "0 2px 4px rgba(238,93,80,0.3)",
                  }}
                >
                  <X size={14} />
                </button>
              </label>
            ) : (
              <label
                data-banner-dropzone
                style={{
                  flex: "1 1 100%",
                  height: "120px",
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
                  transition: "all 0.3s ease",
                }}
              >
                {isUploading ? (
                  <Loader2 size={32} className="animate-spin" />
                ) : (
                  <Upload size={32} />
                )}
                <span
                  style={{
                    fontSize: "14px",
                    fontWeight: "600",
                    textAlign: "center",
                    padding: "0 5px",
                  }}
                >
                  {isUploading ? "Uploading..." : "Click or drag to upload image"}
                </span>
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                />
              </label>
            )}
          </div>
        </div>

        <div className={styles.formActions} data-form-actions>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isPending || isUploading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isPending || isUploading || !formData.name || !formData.image}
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
