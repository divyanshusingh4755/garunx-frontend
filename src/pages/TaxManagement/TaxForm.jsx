import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Hash, Percent, FileText, AlignLeft, ShieldCheck } from "lucide-react";
import { createTax, updateTax } from "../../services/taxServices";
import styles from "../Coupon/coupon.module.css";

const generateCode = (name) => {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "_") // Non-alphanumeric characters become underscores
    .replace(/_+/g, "_") // Merge multiple underscores
    .replace(/^_|_$/g, ""); // Remove leading/trailing underscores
};

const TaxForm = ({ editData, onClose }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: editData?.name || "",
    code: editData?.code || "",
    treatment: editData?.treatment || "TAXABLE",
    totalRate: editData?.totalRate !== undefined ? editData.totalRate : "",
    description: editData?.description || "",
  });

  const mutation = useMutation({
    mutationFn: (data) => (editData?._id ? updateTax(editData._id, data) : createTax(data)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["taxes"] });
      if (onClose) onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      totalRate: formData.totalRate === "" ? 0 : Number(formData.totalRate),
    };
    mutation.mutate(payload);
  };

  return (
    <div className={styles.formContainer} data-compact-form>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid} data-form-grid>
          <div className={styles.fieldRow} data-form-row="pair">
            <div className={styles.field} data-form-field>
              <label>
                <FileText size={14} /> TAX NAME
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    name: val,
                    code: editData?._id ? prev.code : generateCode(val), // Auto generate only when creating
                  }));
                }}
                placeholder="e.g. GST 18%"
                required
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  outline: "none",
                  fontSize: "14px",
                  color: "#2b3674",
                }}
              />
            </div>
            <div className={styles.field} data-form-field>
              <label>
                <Hash size={14} /> TAX CODE
              </label>
              <input
                type="text"
                value={formData.code}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase().replace(/\s+/g, "_");
                  setFormData((prev) => ({ ...prev, code: val }));
                }}
                placeholder="e.g. GST_18"
                required
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  outline: "none",
                  fontSize: "14px",
                  color: "#2b3674",
                }}
              />
            </div>
          </div>

          <div className={styles.fieldRow} data-form-row="pair">
            <div className={styles.field} data-form-field>
              <label>
                <ShieldCheck size={14} /> TREATMENT
              </label>
              <select
                value={formData.treatment}
                onChange={(e) => setFormData({ ...formData, treatment: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  outline: "none",
                  fontSize: "14px",
                  color: "#2b3674",
                  backgroundColor: "#fff",
                }}
              >
                <option value="TAXABLE">TAXABLE</option>
                <option value="EXEMPT">EXEMPT</option>
                <option value="NIL_RATED">NIL RATED</option>
                <option value="NON_GST">NON GST</option>
              </select>
            </div>
            <div className={styles.field} data-form-field>
              <label>
                <Percent size={14} /> TOTAL RATE (%)
              </label>
              <input
                type="number"
                value={formData.totalRate}
                onChange={(e) => setFormData({ ...formData, totalRate: Number(e.target.value) })}
                min="0"
                max="100"
                step="0.01"
                required
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  outline: "none",
                  fontSize: "14px",
                  color: "#2b3674",
                }}
              />
            </div>
          </div>

          <div className={styles.fieldRow} data-form-row="full">
            <div className={styles.field} data-form-field style={{ width: "100%" }}>
              <label>
                <AlignLeft size={14} /> DESCRIPTION
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Description of the tax profile..."
                style={{
                  width: "100%",
                  minHeight: "80px",
                  padding: "10px",
                  border: "1px solid #e0e5f2",
                  borderRadius: "8px",
                  outline: "none",
                  fontSize: "14px",
                  color: "#2b3674",
                  resize: "vertical",
                }}
              />
            </div>
          </div>
        </div>

        <div className={styles.formActions} data-form-actions>
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button type="submit" className={styles.submitBtn} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update Tax Profile"
            ) : (
              "Save Tax Profile"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TaxForm;
