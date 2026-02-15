import React, { useState } from "react";
import { MapPin, Upload, Loader2, Info, CheckCircle2 } from "lucide-react";
import {
  uploadLocationImage,
  createLocation,
} from "../../services/locationServices";
import { toast } from "react-hot-toast";
import styles from "./addLocation.module.css";

const AddLocation = () => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const [formData, setFormData] = useState({
    name: "name",
    country: "India",
    state: "",
    city: "",
    fullAddress: "",
    pincode: "",
    description: "",
  });

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const res = await uploadLocationImage(file);

      const finalUrl =
        res.url ||
        res.data?.url ||
        (typeof res.data === "string" ? res.data : "");

      if (finalUrl) {
        setImageUrl(finalUrl);
        toast.success("Image uploaded!");
      } else {
        console.error("URL not found in response:", res);
        toast.error("Image upload success but URL missing!");
      }
    } catch {
      toast.error("Upload failed! Check API Path in Service.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!imageUrl) {
      return toast.error("Please upload a location image first");
    }

    const finalPayload = {
      ...formData,
      name: formData.name || formData.city,
      image: imageUrl,
      pincode: Number(formData.pincode),
    };

    setLoading(true);
    try {
      await createLocation(finalPayload);
      toast.success("Location created successfully!");

      // Reset Form
      setFormData({
        country: "India",
        state: "",
        city: "",
        fullAddress: "",
        pincode: "",
        description: "",
      });
      setImageUrl("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create location");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.infographHeader}>
        <div className={styles.iconCircle}>
          <MapPin size={32} />
        </div>
        <div className={styles.headerText}>
          <h1>Location Registration</h1>
          <p>Register new service points with precise data and images</p>
        </div>
      </div>

      <div className={styles.contentGrid}>
        {/* Form Section */}
        <div className={styles.formCard}>
          <form onSubmit={handleSubmit}>
            <div className={styles.inputGrid}>
              <div className={styles.inputGroup}>
                <label>Location Name (Required)</label>
                <input
                  type="text"
                  placeholder="e.g. Noida Branch / Head Office"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </div>
              <div className={styles.inputGroup}>
                <label>Country (Fixed)</label>
                <input
                  type="text"
                  value={formData.country}
                  readOnly
                  className={styles.readOnly}
                />
              </div>
              <div className={styles.inputGroup}>
                <label>State</label>
                <input
                  type="text"
                  required
                  value={formData.state}
                  onChange={(e) =>
                    setFormData({ ...formData, state: e.target.value })
                  }
                />
              </div>
              <div className={styles.inputGroup}>
                <label>City</label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) =>
                    setFormData({ ...formData, city: e.target.value })
                  }
                />
              </div>
              <div className={styles.inputGroup}>
                <label>Pincode</label>
                <input
                  type="number"
                  required
                  value={formData.pincode}
                  onChange={(e) =>
                    setFormData({ ...formData, pincode: e.target.value })
                  }
                />
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label>Full Address</label>
              <textarea
                required
                rows="2"
                value={formData.fullAddress}
                onChange={(e) =>
                  setFormData({ ...formData, fullAddress: e.target.value })
                }
              ></textarea>
            </div>

            <div className={styles.inputGroup}>
              <label>Description</label>
              <textarea
                rows="3"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              ></textarea>
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading || uploading}
            >
              {loading ? (
                <>
                  <Loader2 className={styles.spin} /> Saving...
                </>
              ) : (
                "Create Location"
              )}
            </button>
          </form>
        </div>

        {/* Media Section */}
        <div className={styles.mediaCard}>
          <div className={styles.sectionTitle}>
            <Info size={18} /> <span>Visual Documentation</span>
          </div>

          <label
            className={`${styles.imageDropzone} ${imageUrl ? styles.hasPreview : ""}`}
          >
            {uploading ? (
              <div className={styles.uploadStatus}>
                <Loader2 className={styles.spin} size={40} />
                <p>Uploading to cloud...</p>
              </div>
            ) : imageUrl ? (
              <div className={styles.previewContainer}>
                <img
                  src={imageUrl}
                  alt="Location"
                  className={styles.previewImage}
                />
                <div className={styles.reuploadOverlay}>
                  <Upload size={20} /> Change Image
                </div>
              </div>
            ) : (
              <div className={styles.placeholder}>
                <Upload size={40} />
                <strong>Select Location Image</strong>
                <p>Recommended: 800x600 PNG/JPG</p>
              </div>
            )}
            <input
              type="file"
              hidden
              accept="image/*"
              onChange={handleImageUpload}
            />
          </label>

          {imageUrl && (
            <div className={styles.successNote}>
              <CheckCircle2 size={16} /> Image linked to database
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AddLocation;
