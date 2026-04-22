import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Upload,
  X,
  MapPin,
  Globe,
  AlignLeft,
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
      queryClient.invalidateQueries(["states"]);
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
    <div className="gx-form-container">
      <form onSubmit={handleSubmit}>
        <div className="gx-input-grid">
          <div className="gx-form-card">
            <div className="gx-section-header">
              <MapPin size={18} /> <span>State Details</span>
            </div>

            <div className="gx-input-grid">
              <div className="gx-input-group">
                <label className="gx-label">STATE</label>
                <input
                  className="gx-input"
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="e.g. MP"
                  required
                />
              </div>
              <div className="gx-input-group">
                <label className="gx-label">COUNTRY</label>
                <input
                  className="gx-input"
                  type="text"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="gx-input-group">
              <label className="gx-label">DESCRIPTION</label>
              <textarea
                className="gx-textarea"
                rows="3"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                placeholder="Enter state description..."
              />
            </div>
          </div>

          <div className="gx-form-card">
            <div className="gx-section-header">
              <Upload size={18} /> <span>PREVIEW IMAGE</span>
            </div>
            <label className={styles.imageDropzone}>
              {isUploading ? (
                <Loader2 className="gx-spin" size={24} />
              ) : formData.image ? (
                <div className={styles.previewContainer}>
                  <img src={formData.image} alt="State Preview" className={styles.previewImage} />
                  <div className={styles.reuploadOverlay}>
                    <Upload size={14} /> Change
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
              <input type="file" onChange={handleImageUpload} hidden accept="image/*" />
            </label>
          </div>
        </div>

        <div className="gx-form-actions">
          <button type="button" onClick={onClose} className="gx-btn-neutral">
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending || isUploading}
            className="gx-btn-primary"
          >
            {mutation.isPending ? "Saving..." : editData?._id ? "Update State" : "Create State"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StateForm;
