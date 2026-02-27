import React, { useState } from "react";
import { Save, Palette, RefreshCw } from "lucide-react";
import { updateTheme } from "../../services/brandingServices";
// toast ko yahan se hata sakte ho agar service handle kar rahi hai
import styles from "./theme.module.css";

const ThemeSettings = () => {
  // Service file khud loading toast handle karegi, par button disable karne ke liye hum local state rakhenge
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [colors, setColors] = useState({
    primary: "#007bff",
    secondary: "#6c757d",
    accent: "#ffc107",
    background: "#ffffff",
    text: "#212259",
  });

  const handleColorChange = (key, value) => {
    setColors((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Service file ab automatic loading, success aur error toast dikhayegi
      await updateTheme(colors);

      // Optional: Agar aap chahte ho ki bina refresh kiye poore dashboard ka color badal jaye:
      // document.documentElement.style.setProperty('--primary-color', colors.primary);
    } catch (err) {
      console.error("Theme update error:", err);
      // Service file ne toast dikha diya hoga, yahan bas error handle kar lo
    } finally {
      setIsSubmitting(false);
    }
  };

  const colorFields = [
    { label: "Primary Color", key: "primary" },
    { label: "Secondary Color", key: "secondary" },
    { label: "Accent Color", key: "accent" },
    { label: "Background Color", key: "background" },
    { label: "Text Color", key: "text" },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Palette size={18} />
        <h4>Branding & Appearance</h4>
      </div>

      <div className={styles.card}>
        <form onSubmit={handleSubmit}>
          <div className={styles.colorGrid}>
            {colorFields.map((field) => (
              <div key={field.key} className={styles.colorItem}>
                <div className={styles.info}>
                  <label>{field.label}</label>
                  <span>{colors[field.key].toUpperCase()}</span>
                </div>
                <div className={styles.pickerWrapper}>
                  <input
                    type="color"
                    value={colors[field.key]}
                    onChange={(e) =>
                      handleColorChange(field.key, e.target.value)
                    }
                    className={styles.colorInput}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className={styles.previewSection}>
            <h3>Live Preview</h3>
            <div
              className={styles.previewBox}
              style={{ backgroundColor: colors.background, color: colors.text }}
            >
              <div className={styles.previewContent}>
                <button
                  style={{ backgroundColor: colors.primary, color: "#fff" }}
                >
                  Primary Button
                </button>
                <button
                  style={{ backgroundColor: colors.secondary, color: "#fff" }}
                >
                  Secondary
                </button>
                <p>
                  Sample text with{" "}
                  <span style={{ color: colors.accent, fontWeight: "bold" }}>
                    Accent Highlight
                  </span>
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={styles.saveBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <RefreshCw className={styles.spin} size={18} />
            ) : (
              <Save size={18} />
            )}
            {isSubmitting ? "Updating..." : "Save Theme Changes"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ThemeSettings;
