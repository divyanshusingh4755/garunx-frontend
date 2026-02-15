import React, { useState } from "react";
import {
  updateLocation,
  uploadLocationImage,
} from "../../services/locationServices";
import { toast } from "react-hot-toast";
import { Camera, Loader2 } from "lucide-react";
import styles from "./locationList.module.css";

const EditLocationForm = ({ initialData, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({ ...initialData });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const tId = toast.loading("Uploading image...");
    try {
      const res = await uploadLocationImage(file);
      const imageUrl = res.url || res.data.url;
      setFormData((prev) => ({ ...prev, image: imageUrl }));
      toast.success("Image uploaded!", { id: tId });
    } catch {
      toast.error("Upload failed", { id: tId });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateLocation(formData._id, formData);
      toast.success("Location updated successfully");
      onSuccess();
    } catch {
      toast.error("Failed to update location");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.editForm}>
      <div className={styles.imageUploadSection}>
        <img src={formData.image} alt="preview" className={styles.previewImg} />
        <label className={styles.uploadLabel}>
          {uploading ? (
            <Loader2 className={styles.spin} size={16} />
          ) : (
            <Camera size={16} />
          )}
          Change Photo
          <input
            type="file"
            hidden
            onChange={handleImageChange}
            disabled={uploading}
          />
        </label>
      </div>

      <input
        type="text"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        placeholder="Location Name"
        required
      />

      <div className={styles.row}>
        <input
          type="text"
          value={formData.city}
          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
          placeholder="City"
        />
        <input
          type="text"
          value={formData.state}
          onChange={(e) => setFormData({ ...formData, state: e.target.value })}
          placeholder="State"
        />
      </div>

      <input
        type="number"
        value={formData.pincode}
        onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
        placeholder="Pincode"
      />

      <div className={styles.actionButtons} style={{ marginTop: "10px" }}>
        <button
          type="submit"
          disabled={loading || uploading}
          className={styles.submitBtn}
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
        <button type="button" onClick={onCancel} className={styles.cancelBtn}>
          Cancel
        </button>
      </div>
    </form>
  );
};

export default EditLocationForm;
