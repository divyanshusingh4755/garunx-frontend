import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Upload,
  X,
  MapPin,
  Globe,
  AlignLeft,
  Hash,
} from "lucide-react";
import {
  uploadLocationImage,
  createState,
  updateState,
} from "../../../services/locationServices";
import styles from "./addState.module.css";
import { toast } from "react-hot-toast";

const StateForm = ({ editData, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    state: editData?.state || "",
    gstCode: editData?.gstCode || "",
    country: editData?.country || "India",
    image: editData?.image || "",
    description: editData?.description || "",
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const imageUrl = res.url || res.data?.url;
      setFormData((prev) => ({ ...prev, image: imageUrl }));
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setIsUploading(false);
    }
  };

  const mutation = useMutation({
    mutationFn: (data) =>
      editData?._id ? updateState(editData._id, data) : createState(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["states"] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.image) return toast.error("Please upload a state image first");
    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          {/* Left Side: Text Details */}
          <div className={styles.inputsColumn}>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label>
                  <MapPin size={14} /> STATE NAME
                </label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) =>
                    setFormData({ ...formData, state: e.target.value })
                  }
                  placeholder="e.g. Karnataka"
                  required
                />
              </div>
              <div className={styles.field}>
                <label>
                  <Globe size={14} /> COUNTRY
                </label>
                <input
                  type="text"
                  value={formData.country}
                  onChange={(e) =>
                    setFormData({ ...formData, country: e.target.value })
                  }
                  required
                />
              </div>
            </div>
            
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label>
                  <Hash size={14} /> GST CODE
                </label>
                <input
                  type="text"
                  value={formData.gstCode}
                  onChange={(e) =>
                    setFormData({ ...formData, gstCode: e.target.value })
                  }
                  placeholder="e.g. 08"
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>
                <AlignLeft size={14} /> DESCRIPTION
              </label>
              <textarea
                rows="4"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                required
                placeholder="Enter state description..."
              />
            </div>
          </div>

          {/* Right Side: Image Upload */}
          <div className={styles.imageColumn}>
            <div className={styles.field}>
              <label>
                <Upload size={14} /> PREVIEW IMAGE
              </label>
              <label className={styles.imageDropzone}>
                {isUploading ? (
                  <Loader2 className="gx-spin" size={24} />
                ) : formData.image ? (
                  <div className={styles.previewContainer}>
                    <img
                      src={formData.image}
                      alt="State Preview"
                      className={styles.previewImage}
                    />
                    <div className={styles.reuploadOverlay}>
                      <Upload size={20} />
                      <span>Change Image</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setFormData({ ...formData, image: "" });
                      }}
                      className={styles.removeImageBtn}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className={styles.placeholder}>
                    <Upload size={24} />
                    <span>Upload Image</span>
                  </div>
                )}
                <input
                  type="file"
                  onChange={handleImageUpload}
                  hidden
                  accept="image/*"
                />
              </label>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending || isUploading}
            className={styles.submitBtn}
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update State"
            ) : (
              "Create State"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StateForm;
