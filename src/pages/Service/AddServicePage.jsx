import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronRight,
  Plus,
  Upload,
  CheckCircle2,
  Loader2,
  X,
  Image as ImageIcon,
  Info,
  Tag,
} from "lucide-react";
import { toast } from "react-hot-toast";

// Services
import { createService } from "../../services/serviceServices";
import { fetchCategories } from "../../services/categoryServices";
import { uploadLocationImage } from "../../services/locationServices";
import RichTextEditor from "../../components/UI/RichTextEditor";

import styles from "./addServicePage.module.css";

const AddServicePage = () => {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Service State ---
  const [serviceData, setServiceData] = useState({
    name: "",
    shortDescription: "",
    fullDescription: "",
    categoryId: "",
    thumbnailImage: "",
    bannerImage: "",
    commissionPercentage: 0,
    isActive: true,
  });

  // --- Data Fetching ---
  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForServiceAdd"],
    queryFn: () => fetchCategories({ type: "service", isActive: true }),
  });

  const categories = useMemo(() => {
    if (!categoriesRes) return [];
    const raw = categoriesRes.categories || categoriesRes.data || categoriesRes;
    let list = [];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw?.data && Array.isArray(raw.data)) {
      list = raw.data;
    } else if (typeof raw === "object" && raw !== null) {
      const possibleKeys = Object.keys(raw).filter((k) => Array.isArray(raw[k]));
      if (possibleKeys.length > 0) list = raw[possibleKeys[0]];
    }
    return list;
  }, [categoriesRes]);

  // Image Uploads
  const handleImageUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        setServiceData((prev) => ({ ...prev, [type]: url }));
      } else {
        toast.error("Failed to get image URL from server");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const findId = (obj) => {
    if (!obj) return null;
    if (typeof obj === "string") return obj;
    const val =
      obj._id ||
      obj.id ||
      obj.data?._id ||
      obj.data?.id ||
      obj.service?._id ||
      obj.data?.service?._id ||
      obj.serviceId ||
      obj;
    if (typeof val === "object") return val.$oid || val._id || val.id || null;
    return val;
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    if (
      !serviceData.name ||
      !serviceData.categoryId ||
      !serviceData.shortDescription ||
      !serviceData.thumbnailImage ||
      !serviceData.bannerImage
    ) {
      return toast.error(
        "Please fill all required fields (Name, Category, Thumbnail, Banner, Short Description)",
      );
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...serviceData,
        commissionPercentage: Number(serviceData.commissionPercentage) || 0,
      };
      console.log("[DEBUG] Creating service with payload:", payload);
      const res = await createService(payload);
      const id = findId(res);

      if (id) {
        toast.success("Service created! Now add subservices and locations.");
        navigate(`/services/${id}`);
      } else {
        navigate("/services");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <button onClick={() => navigate("/services")} className={styles.backBtn}>
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className={styles.title}>Create New Service</h1>
          <p className={styles.subtitle}>Fill in the basic details to launch your service</p>
        </div>
      </div>

      <div className={styles.contentCard}>
        <form onSubmit={handleCreateService} className={styles.formSection}>
          <div className={styles.sectionHeader}>
            <h3>SERVICE BASICS</h3>
          </div>

          <div className="gx-input-grid">
            <div className="gx-input-group">
              <label className="gx-label">SERVICE NAME *</label>
              <input
                type="text"
                className="gx-input"
                placeholder="e.g. Funeral Service"
                value={serviceData.name}
                onChange={(e) => setServiceData({ ...serviceData, name: e.target.value })}
                required
              />
            </div>
            <div className="gx-input-group">
              <label className="gx-label">CATEGORY *</label>
              <select
                className="gx-select"
                value={serviceData.categoryId}
                onChange={(e) => setServiceData({ ...serviceData, categoryId: e.target.value })}
                required
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.label || cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="gx-input-group">
            <label className="gx-label">COMMISSION PERCENTAGE (%)</label>
            <input
              type="number"
              className="gx-input"
              placeholder="e.g. 10"
              value={serviceData.commissionPercentage}
              onChange={(e) =>
                setServiceData({ ...serviceData, commissionPercentage: e.target.value })
              }
              min="0"
              max="100"
            />
          </div>

          <div className="gx-input-group">
            <label className="gx-label">SHORT DESCRIPTION (REQUIRED) *</label>
            <input
              type="text"
              className="gx-input"
              placeholder="Brief summary for list view..."
              value={serviceData.shortDescription}
              onChange={(e) => setServiceData({ ...serviceData, shortDescription: e.target.value })}
              required
            />
          </div>

          <div className="gx-input-group">
            <label className="gx-label">FULL DESCRIPTION</label>
            <RichTextEditor
              value={serviceData.fullDescription}
              onChange={(html) => setServiceData({ ...serviceData, fullDescription: html })}
              placeholder="Detailed service explanation..."
            />
          </div>

          <div className={styles.imageGridContainer}>
            <div className={styles.imageBox}>
              <label className="gx-label">THUMBNAIL IMAGE *</label>
              <div className={styles.uploadContainer}>
                <label className={styles.uploadStrip}>
                  <Plus size={20} />
                  <span>
                    {serviceData.thumbnailImage ? "Change Thumbnail" : "Upload Thumbnail"}
                  </span>
                  <input
                    type="file"
                    hidden
                    onChange={(e) => handleImageUpload(e, "thumbnailImage")}
                  />
                </label>
                {serviceData.thumbnailImage && (
                  <div className={styles.previewBox}>
                    <img src={serviceData.thumbnailImage} alt="Thumbnail Preview" />
                    <button
                      type="button"
                      className={styles.removeImg}
                      onClick={() => setServiceData({ ...serviceData, thumbnailImage: "" })}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.imageBox}>
              <label className="gx-label">BANNER IMAGE *</label>
              <div className={styles.uploadContainer}>
                <label className={styles.uploadStrip}>
                  <Plus size={20} />
                  <span>{serviceData.bannerImage ? "Change Banner" : "Upload Banner"}</span>
                  <input type="file" hidden onChange={(e) => handleImageUpload(e, "bannerImage")} />
                </label>
                {serviceData.bannerImage && (
                  <div className={styles.previewBox}>
                    <img src={serviceData.bannerImage} alt="Banner Preview" />
                    <button
                      type="button"
                      className={styles.removeImg}
                      onClick={() => setServiceData({ ...serviceData, bannerImage: "" })}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={styles.footerActions}>
            <button type="button" className="gx-btn-neutral" onClick={() => navigate("/services")}>
              Cancel
            </button>
            <button type="submit" className="gx-btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="gx-spin" size={18} /> Saving...
                </>
              ) : (
                <>
                  Create Service <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddServicePage;
