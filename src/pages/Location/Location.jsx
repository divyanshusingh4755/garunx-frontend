import React, { useState } from "react";
import { MapPin, Upload, Loader2, Info, CheckCircle2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios"; // Direct axios for simplicity or use your services
import {
  uploadLocationImage,
  createLocation,
} from "../../services/locationServices";
import styles from "./addLocation.module.css";

const AddLocation = () => {
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    country: "India",
    state: "",
    city: "",
    fullAddress: "",
    pincode: "",
    description: "",
  });

  // --- 📡 FETCH STATES ---
  const { data: statesRes, isLoading: statesLoading } = useQuery({
    queryKey: ["allStates"],
    queryFn: async () => {
      const res = await axios.get(
        "https://garunx-backend.onrender.com/api/state/get-all-state",
      );
      return res.data?.data || [];
    },
  });

  // --- 📡 FETCH CITIES ---
  const { data: citiesRes, isLoading: citiesLoading } = useQuery({
    queryKey: ["allCities"],
    queryFn: async () => {
      const res = await axios.get(
        "https://garunx-backend.onrender.com/api/city/get-all-city",
      );
      return res.data?.data || [];
    },
  });

  // Filter cities based on selected state
  const filteredCities =
    citiesRes?.filter((c) => !formData.state || c.state === formData.state) ||
    [];

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file!");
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
      alert("Please upload a location image first!");
      return;
    }

    const finalPayload = {
      ...formData,
      name: formData.name.trim() || formData.city.trim(),
      pincode: Number(formData.pincode),
      image: imageUrl,
    };

    setLoading(true);
    try {
      await createLocation(finalPayload);
      setFormData({
        name: "",
        country: "India",
        state: "",
        city: "",
        fullAddress: "",
        pincode: "",
        description: "",
      });
      setImageUrl("");
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* <div className={styles.infographHeader}>
        <div className={styles.iconCircle}>
          <MapPin size={20} />
        </div>
        <div className={styles.headerText}>
          <h1>Location Registration</h1>
          <p>Register new service points with precise data</p>
        </div>
      </div> */}

      <div className={styles.contentGrid}>
        <div className={styles.formCard}>
          <form onSubmit={handleSubmit}>
            <div className={styles.inputGrid}>
              <div className={styles.inputGroup}>
                <label>Location Name</label>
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

              {/* --- STATE DROPDOWN --- */}
              <div className={styles.inputGroup}>
                <label>
                  State{" "}
                  {statesLoading && (
                    <Loader2 size={12} className={styles.spin} />
                  )}
                </label>
                <select
                  required
                  className={styles.selectInput}
                  value={formData.state}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      state: e.target.value,
                      city: "",
                    })
                  }
                >
                  <option value="">Select State</option>
                  {statesRes?.map((s) => (
                    <option key={s._id} value={s.state}>
                      {s.state}
                    </option>
                  ))}
                </select>
              </div>

              {/* --- CITY DROPDOWN --- */}
              <div className={styles.inputGroup}>
                <label>
                  City{" "}
                  {citiesLoading && (
                    <Loader2 size={12} className={styles.spin} />
                  )}
                </label>
                <select
                  required
                  className={styles.selectInput}
                  disabled={!formData.state}
                  value={formData.city}
                  onChange={(e) =>
                    setFormData({ ...formData, city: e.target.value })
                  }
                >
                  <option value="">
                    {formData.state ? "Select City" : "Choose State First"}
                  </option>
                  {filteredCities.map((c) => (
                    <option key={c._id} value={c.city}>
                      {c.city}
                    </option>
                  ))}
                </select>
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
                <Loader2 className={styles.spin} size={18} />
              ) : (
                "Create Location"
              )}
            </button>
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
                  <Upload size={20} /> Change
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
