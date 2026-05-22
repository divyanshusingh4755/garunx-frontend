import React, { useState, useMemo } from "react";
import { MapPin, Upload, Loader2, Info, CheckCircle2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  uploadLocationImage,
  createLocation,
  fetchAllStates,
  fetchAllCities,
} from "../../services/locationServices";
import styles from "./addLocation.module.css";
import { toast } from "react-hot-toast";

const AddLocation = ({ onClose }) => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    country: "India",
    stateId: "",
    cityId: "",
    fullAddress: "",
    pincode: "",
    description: "",
  });

  // --- 📡 FETCH STATES ---
  const { data: statesRes = [], isLoading: statesLoading } = useQuery({
    queryKey: ["allStates"],
    queryFn: () => fetchAllStates(),
  });

  // --- 📡 FETCH CITIES ---
  const { data: citiesRes = [], isLoading: citiesLoading } = useQuery({
    queryKey: ["allCities"],
    queryFn: () => fetchAllCities(),
  });

  // Filter cities based on selected state
  const filteredCities = useMemo(() => {
    const list = citiesRes?.data || citiesRes || [];
    if (!Array.isArray(list)) return [];
    // citiesRes items now have stateIdVal from normalization in fetchAllCities
    return list.filter((c) => !formData.stateId || c.stateIdVal === formData.stateId);
  }, [citiesRes, formData.stateId]);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file!");
      return;
    }

    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const finalUrl =
        res?.data?.url ||
        res?.url ||
        (typeof res?.data === "string" ? res.data : "");
      if (finalUrl) setImageUrl(finalUrl);
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!imageUrl) {
      toast.error("Please upload a location image first!");
      return;
    }

    const finalPayload = {
      ...formData,
      name: formData.name.trim() || "",
      pincode: Number(formData.pincode),
      image: imageUrl,
    };

    setLoading(true);
    try {
      await createLocation(finalPayload);
      setFormData({
        name: "",
        country: "India",
        stateId: "",
        cityId: "",
        fullAddress: "",
        pincode: "",
        description: "",
      });
      setImageUrl("");
      if (onClose) onClose(); // Auto-close modal and refresh data
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.contentGrid}>
        <div className={styles.formCard}>
          <div className={styles.sectionTitle}>
             <MapPin size={18} color="#0076BE" /> <span>General Information</span>
          </div>
          <form onSubmit={handleSubmit}>
            <div className={styles.inputGrid}>
              <div className={styles.inputGroup}>
                <label>LOCATION NAME *</label>
                <input
                  type="text"
                  placeholder="e.g. Noida HQ"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </div>

              <div className={styles.inputGroup}>
                <label>PINCODE *</label>
                <input
                  type="text"
                  required
                  value={formData.pincode}
                  placeholder="6-digit pincode"
                  onChange={(e) =>
                    setFormData({ ...formData, pincode: e.target.value })
                  }
                />
              </div>

              {/* --- STATE DROPDOWN --- */}
              <div className={styles.inputGroup}>
                <label>
                  STATE *
                  {statesLoading && (
                    <Loader2 size={12} className="gx-spin" style={{ marginLeft: '5px' }} />
                  )}
                </label>
                <select
                  required
                  className={styles.selectInput}
                  value={formData.stateId}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      stateId: e.target.value,
                      cityId: "",
                    })
                  }
                >
                  <option value="">Select State</option>
                  {statesRes?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.state || s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* --- CITY DROPDOWN --- */}
              <div className={styles.inputGroup}>
                <label>
                  CITY *
                  {citiesLoading && (
                    <Loader2 size={12} className="gx-spin" style={{ marginLeft: '5px' }} />
                  )}
                </label>
                <select
                  required
                  className={styles.selectInput}
                  disabled={!formData.stateId}
                  value={formData.cityId}
                  onChange={(e) =>
                    setFormData({ ...formData, cityId: e.target.value })
                  }
                >
                  <option value="">
                    {formData.stateId ? "Select City" : "Choose State First"}
                  </option>
                  {filteredCities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.city || c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label>FULL ADDRESS *</label>
              <textarea
                required
                rows="2"
                placeholder="Enter complete building/street address..."
                value={formData.fullAddress}
                onChange={(e) =>
                  setFormData({ ...formData, fullAddress: e.target.value })
                }
              ></textarea>
            </div>

            <div className={styles.inputGroup}>
              <label>DESCRIPTION</label>
              <textarea
                rows="3"
                placeholder="Briefly describe this location..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              ></textarea>
            </div>

            <div className={styles.formFooter}>
                <button
                type="submit"
                className={styles.submitBtn}
                disabled={loading || uploading}
                >
                {loading ? (
                    <>
                    <Loader2 className="gx-spin" size={18} /> Saving...
                    </>
                ) : (
                    "Create Location"
                )}
                </button>
            </div>
          </form>
        </div>

        {/* --- IMAGE UPLOAD CARD --- */}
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
                <p>Uploading...</p>
              </div>
            ) : imageUrl ? (
              <div className={styles.previewContainer}>
                <img
                  src={imageUrl}
                  alt="Preview"
                  className={styles.previewImage}
                />
                <div className={styles.reuploadOverlay}>
                  <Upload size={20} />
                  <span>Change Image</span>
                </div>
              </div>
            ) : (
              <div className={styles.placeholder}>
                <Upload size={20} />
                <strong>Select Image</strong>
              </div>
            )}
            <input
              type="file"
              hidden
              accept="image/*"
              onChange={handleImageUpload}
              disabled={uploading}
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export default AddLocation;
