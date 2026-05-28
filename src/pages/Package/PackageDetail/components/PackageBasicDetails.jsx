import React, { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePackage } from "../../../../services/packageServices";
import { Pencil, Check, X, Upload, Bold, Type, List, ListOrdered, Package as PackageIcon } from "lucide-react";
import { uploadLocationImage } from "../../../../services/locationServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const PackageBasicDetails = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const updateMutation = useMutation({
    mutationFn: (payload) => updatePackage(pkg._id || pkg.id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      queryClient.invalidateQueries(["packages"]);
      setEditingField(null);
    }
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
            label="Slug" 
            field="slug" 
            value={pkg.slug} 
            isEditing={false}
            canEdit={false}
         />
         <EditableRow 
            label="Category" 
            field="categoryId" 
            value={pkg.categoryId || pkg.category || "Not Set"} 
            isEditing={false}
            canEdit={false}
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
            value={pkg.fullDescription} 
            isEditing={editingField === "fullDescription"}
            editValue={editValue}
            setEditValue={setEditValue}
            onStart={() => startEditing("fullDescription", pkg.fullDescription)}
            onSave={handleSave}
            onCancel={() => setEditingField(null)}
            type="html"
         />
      </div>

      <div className={styles.imageSectionBottom} style={{ gridColumn: '1 / -1', display: 'flex', gap: '20px' }}>
        <div>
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

        <div>
          <label className={styles.fieldLabel}>Banner Image</label>
          <div 
            className={styles.detailImageContainer}
            onClick={() => document.getElementById("pkgBannerInput").click()}
          >
            {pkg.bannerImage ? (
              <div className={styles.detailImageWrapper}>
                <img 
                  src={pkg.bannerImage} 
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
const EditableRow = ({ label, value, isEditing, editValue, setEditValue, onStart, onSave, onCancel, type = "text", options = [], canEdit = true }) => {
  const editorialRef = useRef(null);

  useEffect(() => {
    if (isEditing && type === "html" && editorialRef.current) {
        editorialRef.current.innerHTML = editValue || "";
    }
  }, [isEditing, type]);

  return (
    <div className={styles.detailRow}>
      <label className={styles.fieldLabel}>{label}</label>
      <div className={styles.fieldValueContainer}>
         {isEditing ? (
           <div className={styles.editInputGroup}>
              {type === "html" ? (
                <div className={styles.rteContainer}>
                  <div className={styles.rteToolbar}>
                    <button type="button" onClick={() => document.execCommand('formatBlock', false, 'h3')} title="Heading"><Type size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('bold', false, null)} title="Bold"><Bold size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('insertUnorderedList', false, null)} title="Bullet List"><List size={16} /></button>
                    <button type="button" onClick={() => document.execCommand('insertOrderedList', false, null)} title="Numbered List"><ListOrdered size={16} /></button>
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
                   {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              ) : (
                <input 
                  type={type}
                  className={styles.inlineInput}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  autoFocus
                />
              )
            }
              <div className={styles.editActions}>
                 <button className={styles.saveBtn} onClick={onSave}><Check size={16} /></button>
                 <button className={styles.cancelBtn} onClick={onCancel}><X size={16} /></button>
              </div>
           </div>
         ) : (
           <div className={styles.displayValueGroup}>
              {type === "html" ? (
                <div className={styles.htmlContentDisplay} dangerouslySetInnerHTML={{ __html: value || "Not Set" }} />
              ) : (
                <span className={styles.fieldDisplayValue}>{value || "Not Set"}</span>
              )}
              {canEdit && (
                <button className={styles.inlineEditBtn} onClick={onStart}>
                  <Pencil size={14} />
                </button>
              )}
           </div>
         )}
      </div>
    </div>
  );
};

export default PackageBasicDetails;
