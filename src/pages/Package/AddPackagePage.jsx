import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Plus, Loader2, X } from "lucide-react";
import { toast } from "react-hot-toast";

// Services
import { createPackage } from "../../services/packageServices";
import { fetchCategories } from "../../services/categoryServices";
import { uploadLocationImage } from "../../services/locationServices";
import RichTextEditor from "../../components/UI/RichTextEditor";
import Loader from "../../components/UI/Loader/Loader";

import styles from "../Service/addServicePage.module.css"; // Reuse styling from service

const AddPackagePage = () => {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Package State ---
  const [packageData, setPackageData] = useState({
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
  const { data: categoriesRes, isLoading: isCategoriesLoading } = useQuery({
    queryKey: ["allCategoriesForPackageAdd"],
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
      const possibleKeys = Object.keys(raw).filter((k) =>
        Array.isArray(raw[k]),
      );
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
        setPackageData((prev) => ({ ...prev, [type]: url }));
      } else {
        toast.error("Failed to get image URL from server");
      }
    } catch (err) {
      console.error(err);
      toast.error("Image upload failed");
    }
  };

  const findId = (obj) => {
    if (!obj) return null;
    if (typeof obj === "string") return obj;
    const val =
      obj._id ||
      obj.id ||
      (obj.data?.package && (obj.data.package._id || obj.data.package.id)) ||
      (obj.data && (obj.data._id || obj.data.id)) ||
      obj;
    if (typeof val === "object" && val?.$oid) return val.$oid;
    // Prevent [object Object] by returning null if it's still an object
    return typeof val === "object" ? null : val;
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    if (
      !packageData.name ||
      !packageData.categoryId ||
      !packageData.shortDescription ||
      !packageData.thumbnailImage ||
      !packageData.bannerImage
    ) {
      return toast.error(
        "Please fill all required fields (Name, Category, Thumbnail, Banner, Short Description)",
      );
    }

    setIsSubmitting(true);
    try {
      console.log("[DEBUG] Creating package with payload:", packageData);
      const payload = {
        ...packageData,
        commissionPercentage: Number(packageData.commissionPercentage) || 0,
        locations: [], // Base package doesn't have locations mapped initially
        tiers: [], // Base package doesn't have tiers mapped initially
      };
      const res = await createPackage(payload);
      const id = findId(res);

      if (id) {
        toast.success(
          "Package created! Now add services, locations and pricing.",
        );
        navigate(`/packages/${id}`);
      } else {
        navigate("/manage-package");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      {isCategoriesLoading && <Loader fullPage={true} text="Loading Categories..." />}
      <div className={styles.header}>
        <button
          onClick={() => navigate("/manage-package")}
          className={styles.backBtn}
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className={styles.title}>Create New Package</h1>
          <p className={styles.subtitle}>
            Fill in the basic details to launch your package
          </p>
        </div>
      </div>

      <div className={styles.contentCard}>
        <form onSubmit={handleCreatePackage} className={styles.formSection}>
          <div className={styles.sectionHeader}>
            <h3>PACKAGE BASICS</h3>
          </div>

          <div className="gx-input-grid">
            <div className="gx-input-group">
              <label className="gx-label">PACKAGE NAME *</label>
              <input
                type="text"
                className="gx-input"
                placeholder="e.g. Premium Package"
                value={packageData.name}
                onChange={(e) =>
                  setPackageData({ ...packageData, name: e.target.value })
                }
                required
              />
            </div>
            <div className="gx-input-group">
              <label className="gx-label">CATEGORY *</label>
              <select
                className="gx-select"
                value={packageData.categoryId}
                onChange={(e) =>
                  setPackageData({ ...packageData, categoryId: e.target.value })
                }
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
              placeholder="e.g. 19"
              value={packageData.commissionPercentage}
              onChange={(e) =>
                setPackageData({
                  ...packageData,
                  commissionPercentage: e.target.value,
                })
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
              value={packageData.shortDescription}
              onChange={(e) =>
                setPackageData({
                  ...packageData,
                  shortDescription: e.target.value,
                })
              }
              required
            />
          </div>

          <div className="gx-input-group">
            <label className="gx-label">FULL DESCRIPTION</label>
            <RichTextEditor
              value={packageData.fullDescription}
              onChange={(html) =>
                setPackageData({ ...packageData, fullDescription: html })
              }
              placeholder="Detailed package explanation..."
            />
          </div>

          <div className={styles.imageGridContainer}>
            <div className={styles.imageBox}>
              <label className="gx-label">THUMBNAIL IMAGE *</label>
              <div className={styles.uploadContainer}>
                <label className={styles.uploadStrip}>
                  <Plus size={20} />
                  <span>
                    {packageData.thumbnailImage
                      ? "Change Thumbnail"
                      : "Upload Thumbnail"}
                  </span>
                  <input
                    type="file"
                    hidden
                    onChange={(e) => handleImageUpload(e, "thumbnailImage")}
                  />
                </label>
                {packageData.thumbnailImage && (
                  <div className={styles.previewBox}>
                    <img
                      src={packageData.thumbnailImage}
                      alt="Thumbnail Preview"
                    />
                    <button
                      type="button"
                      className={styles.removeImg}
                      onClick={() =>
                        setPackageData({ ...packageData, thumbnailImage: "" })
                      }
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
                  <span>
                    {packageData.bannerImage
                      ? "Change Banner"
                      : "Upload Banner"}
                  </span>
                  <input
                    type="file"
                    hidden
                    onChange={(e) => handleImageUpload(e, "bannerImage")}
                  />
                </label>
                {packageData.bannerImage && (
                  <div className={styles.previewBox}>
                    <img src={packageData.bannerImage} alt="Banner Preview" />
                    <button
                      type="button"
                      className={styles.removeImg}
                      onClick={() =>
                        setPackageData({ ...packageData, bannerImage: "" })
                      }
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={styles.footerActions}>
            <button
              type="button"
              className="gx-btn-neutral"
              onClick={() => navigate("/manage-package")}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="gx-btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="gx-spin" size={18} /> Saving...
                </>
              ) : (
                <>
                  Create Package <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPackagePage;
