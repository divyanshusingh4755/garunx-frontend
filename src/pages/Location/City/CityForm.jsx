import React, { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload, X, MapPin, Globe, AlignLeft } from "lucide-react";
import {
  uploadLocationImage,
  createCity,
  updateCity,
  fetchAllStates,
} from "../../../services/locationServices";
import styles from "./addCity.module.css";
import { toast } from "react-hot-toast";

const CityForm = ({ editData, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [formData, setFormData] = useState({
    stateId: editData?.stateIdVal || editData?.stateId || editData?.state?._id || "",
    city: editData?.city || editData?.name || "",
    image: editData?.image || "",
    description: editData?.description || "",
  });

  // Fetch states for dropdown
  const { data: statesRaw = [] } = useQuery({
    queryKey: ["states"],
    queryFn: fetchAllStates,
  });

  const states = useMemo(() => {
    const list = statesRaw?.data || statesRaw || [];
    return Array.isArray(list) ? list : [];
  }, [statesRaw]);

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
      editData?._id ? updateCity(editData._id?.$oid || editData._id, data) : createCity(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cities"] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.image) return toast.error("Please upload a city image first");
    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          {/* Left Column: Text Details */}
          <div className={styles.inputsColumn}>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label>
                  <MapPin size={14} /> SELECT STATE
                </label>
                <select
                  value={formData.stateId}
                  onChange={(e) => setFormData({ ...formData, stateId: e.target.value })}
                  required
                >
                  <option value="">Select State...</option>
                  {states.map((s) => (
                    <option key={s._id?.$oid || s._id} value={s._id?.$oid || s._id}>
                      {s.state || s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label>
                  <Globe size={14} /> CITY NAME
                </label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Haridwar"
                  required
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
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                placeholder="Enter city description..."
              />
            </div>
          </div>

          {/* Right Column: Image */}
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
                    <img src={formData.image} alt="City Preview" className={styles.previewImage} />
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
                <input type="file" onChange={handleImageUpload} hidden accept="image/*" />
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
              "Update City"
            ) : (
              "Create City"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CityForm;
