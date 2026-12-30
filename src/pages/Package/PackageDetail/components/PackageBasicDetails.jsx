import PermissionGuard from "../../../../components/RBAC/PermissionGuard";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { updatePackage } from "../../../../services/packageServices";
import { fetchCategories } from "../../../../services/categoryServices";
import {
  Pencil,
  Check,
  X,
  Upload,
  Bold,
  Type,
  List,
  ListOrdered,
  Package as PackageIcon,
} from "lucide-react";
import { uploadLocationImage } from "../../../../services/locationServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const PackageBasicDetails = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const { data: categoriesRes } = useQuery({
    queryKey: ["allCategoriesForPackageDetail"],
    queryFn: () => fetchCategories({ type: "service", isActive: true }),
  });

  const categoriesList = useMemo(() => {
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

  const updateMutation = useMutation({
    mutationFn: (payload) => updatePackage(pkg._id || pkg.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["packageDetail", pkg._id || pkg.id],
      });
      queryClient.invalidateQueries({ queryKey: ["packages"] });
      setEditingField(null);
    },
  });

  const startEditing = (field, value) => {
    setEditingField(field);
    setEditValue(value || "");
  };

  const handleSave = () => {
    const payload = {};
    payload[editingField] = editValue;
    updateMutation.mutate(payload);
  };

  const handleImageUpdate = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url) {
        updateMutation.mutate({ [type]: url });
      }
    } catch (err) {
      console.error("Image upload failed:", err);
      toast.error("Image upload failed");
    }
  };

  // Resolve category name from object or plain ID string
  const getCategoryName = () => {
    const cat = pkg.category || pkg.categoryId;
    if (!cat) return "Not Set";
    if (typeof cat === "object" && (cat.name || cat.label)) return cat.name || cat.label;
    // cat is a plain ID string — look it up in fetched list
    const catId = typeof cat === "object" ? cat._id || cat.id : cat;
    const found = categoriesList.find((c) => (c._id || c.id) === catId);
    return found?.name || found?.label || found?.value || catId || "Not Set";
  };

  return (
    <div className={styles.detailsGridContainer}>
      {/* Left Column */}
      <div className={styles.detailColumn}>
        <EditableRow
          label="Package Name"
          field="name"
          value={pkg.name}
          isEditing={editingField === "name"}
          editValue={editValue}
          setEditValue={setEditValue}
          onStart={() => startEditing("name", pkg.name)}
          onSave={handleSave}
          onCancel={() => setEditingField(null)}
        />
        <EditableRow
          label="Category"
          field="categoryId"
          value={getCategoryName()}
          isEditing={editingField === "categoryId"}
          editValue={editValue}
          setEditValue={setEditValue}
          onStart={() =>
            startEditing(
              "categoryId",
              pkg.categoryId ||
                (typeof pkg.category === "object"
                  ? pkg.category?._id || pkg.category?.id
                  : pkg.category),
            )
          }
          onSave={handleSave}
          onCancel={() => setEditingField(null)}
          type="select"
          options={[
            { value: "", label: "Select Category" },
            ...categoriesList.map((c) => ({
              value: c._id || c.id,
              label: c.name || c.label || c.value,
            })),
          ]}
        />
        <EditableRow
          label="Commission Percentage (%)"
          field="commissionPercentage"
          value={pkg.commissionPercentage != null ? `${pkg.commissionPercentage}%` : "0%"}
          isEditing={editingField === "commissionPercentage"}
          editValue={editValue}
          setEditValue={setEditValue}
          onStart={() => startEditing("commissionPercentage", pkg.commissionPercentage || 0)}
          onSave={() => {
            if (editValue === "") return toast.error("Required field");
            updateMutation.mutate({ commissionPercentage: Number(editValue) });
          }}
          onCancel={() => setEditingField(null)}
          type="number"
        />
      </div>

      {/* Middle Column */}
      <div className={styles.detailColumn}>
        <EditableRow
          label="Short Description"
          field="shortDescription"
          value={pkg.shortDescription}
          isEditing={editingField === "shortDescription"}
          editValue={editValue}
          setEditValue={setEditValue}
          onStart={() => startEditing("shortDescription", pkg.shortDescription)}
          onSave={handleSave}
          onCancel={() => setEditingField(null)}
          type="textarea"
        />
      </div>

      {/* Right Column */}
      <div className={styles.detailColumn}>
        <EditableRow
          label="Full Description"
          field="fullDescription"
          value={pkg.fullDescription || pkg.fullDesc}
          isEditing={editingField === "fullDescription"}
          editValue={editValue}
          setEditValue={setEditValue}
          onStart={() => startEditing("fullDescription", pkg.fullDescription)}
          onSave={handleSave}
          onCancel={() => setEditingField(null)}
          type="html"
        />
      </div>

      <div className={styles.imageSectionBottom}>
        <div style={{ flex: 1 }}>
          <label className={styles.fieldLabel}>Thumbnail Image</label>
          <div
            className={styles.detailImageContainer}
            onClick={() => document.getElementById("pkgThumbInput").click()}
          >
            {pkg.thumbnailImage || pkg.image ? (
              <div className={styles.detailImageWrapper}>
                <img
                  src={pkg.thumbnailImage || pkg.image}
                  alt="Thumbnail"
                  className={styles.detailPreviewImg}
                />
                <div className={styles.imageEditOverlay}>
                  <Upload size={20} />
                  <span>Change</span>
                </div>
              </div>
            ) : (
              <div className={styles.detailImageFallback}>
                <PackageIcon size={48} color="#a3aed0" />
                <span>Upload</span>
              </div>
            )}
            <input
              id="pkgThumbInput"
              type="file"
              hidden
              accept="image/*"
              onChange={(e) => handleImageUpdate(e, "thumbnailImage")}
            />
          </div>
        </div>

        <div style={{ flex: 1 }}>
          <label className={styles.fieldLabel}>Banner Image</label>
          <div
            className={styles.detailImageContainer}
            onClick={() => document.getElementById("pkgBannerInput").click()}
          >
            {pkg.bannerImage || pkg.banner ? (
              <div className={styles.detailImageWrapper}>
                <img
                  src={pkg.bannerImage || pkg.banner}
                  alt="Banner"
                  className={styles.detailPreviewImg}
                />
                <div className={styles.imageEditOverlay}>
                  <Upload size={20} />
                  <span>Change</span>
                </div>
              </div>
            ) : (
              <div className={styles.detailImageFallback}>
                <PackageIcon size={48} color="#a3aed0" />
                <span>Upload</span>
              </div>
            )}
            <input
              id="pkgBannerInput"
              type="file"
              hidden
              accept="image/*"
              onChange={(e) => handleImageUpdate(e, "bannerImage")}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Sub-component for Editable Row ---
const EditableRow = ({
  label,
  value,
  isEditing,
  editValue,
  setEditValue,
  onStart,
  onSave,
  onCancel,
  type = "text",
  options = [],
  canEdit = true,
}) => {
  const editorialRef = useRef(null);

  useEffect(() => {
    if (isEditing && type === "html" && editorialRef.current) {
      const html = editValue || "";
      if (editorialRef.current.innerHTML !== html) {
        editorialRef.current.innerHTML = html;
      }
    }
  }, [editValue, isEditing, type]);

  return (
    <div className={styles.detailRow}>
      <label className={styles.fieldLabel}>{label}</label>
      <div className={styles.fieldValueContainer}>
        {isEditing ? (
          <div className={styles.editInputGroup}>
            {type === "html" ? (
              <div className={styles.rteContainer}>
                <div className={styles.rteToolbar}>
                  <button
                    type="button"
                    onClick={() => document.execCommand("formatBlock", false, "h3")}
                    title="Heading"
                  >
                    <Type size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => document.execCommand("bold", false, null)}
                    title="Bold"
                  >
                    <Bold size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => document.execCommand("insertUnorderedList", false, null)}
                    title="Bullet List"
                  >
                    <List size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => document.execCommand("insertOrderedList", false, null)}
                    title="Numbered List"
                  >
                    <ListOrdered size={16} />
                  </button>
                </div>
                <div
                  ref={editorialRef}
                  className={styles.rteEditor}
                  contentEditable
                  onInput={(e) => setEditValue(e.currentTarget.innerHTML)}
                />
              </div>
            ) : type === "textarea" ? (
              <textarea
                className={styles.inlineTextarea}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                autoFocus
              />
            ) : type === "select" ? (
              <select
                className={styles.inlineSelect}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                autoFocus
              >
                {options.map((opt) => {
                  const val = typeof opt === "object" ? opt.value : opt;
                  const label = typeof opt === "object" ? opt.label : opt;
                  return (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  );
                })}
              </select>
            ) : (
              <input
                type={type}
                className={styles.inlineInput}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                autoFocus
              />
            )}
            <div className={styles.editActions}>
              <PermissionGuard capability="package.update">
                <button className={styles.saveBtn} onClick={onSave}>
                  <Check size={16} />
                </button>
              </PermissionGuard>
              <button className={styles.cancelBtn} onClick={onCancel}>
                <X size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.displayValueGroup}>
            {type === "html" ? (
              <div
                className={styles.htmlContentDisplay}
                dangerouslySetInnerHTML={{ __html: value || "Not Set" }}
              />
            ) : (
              <span className={styles.fieldDisplayValue}>{value || "Not Set"}</span>
            )}
            {canEdit && (
              <PermissionGuard capability="package.update">
                <button className={styles.inlineEditBtn} onClick={onStart}>
                  <Pencil size={14} />
                </button>
              </PermissionGuard>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PackageBasicDetails;
