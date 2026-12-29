import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, ShieldCheck, Activity } from "lucide-react";
import { createTier, updateTier } from "../../services/tierServices";
import styles from "./tier.module.css";
import { toast } from "react-hot-toast";

const TierForm = ({ editData, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: editData?.name || "",
    tierReference: editData?.tierReference || "",
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
  });

  const mutation = useMutation({
    mutationFn: (data) =>
      editData?._id ? updateTier(editData._id, data) : createTier(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["tiers"],
      });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("Tier name is required");
    if (!formData.tierReference.trim()) return toast.error("Tier reference is required");

    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label>
              <Tag size={14} /> TIER NAME *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => {
                const name = e.target.value;
                // Auto-generate reference logic
                const ref = name.trim()
                  ? name.trim().toUpperCase().replace(/\s+/g, '_') + "_PLAN"
                  : "";
                setFormData({ ...formData, name, tierReference: ref });
              }}
              placeholder="e.g. Premium"
              required
            />
          </div>

          <div className={styles.field}>
            <label>
              <ShieldCheck size={14} /> TIER REFERENCE *
            </label>
            <input
              type="text"
              value={formData.tierReference}
              onChange={(e) =>
                setFormData({ ...formData, tierReference: e.target.value.toUpperCase().replace(/\s+/g, '_') })
              }
              placeholder="e.g. PREMIUM_PLAN"
              required
            />
          </div>

          <div className={styles.field}>
            <label>
              <Activity size={14} /> STATUS
            </label>
            <select
              value={formData.isActive}
              onChange={(e) =>
                setFormData({ ...formData, isActive: e.target.value === "true" })
              }
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>

        <div className={styles.formActions}>
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className={styles.submitBtn}
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update Tier"
            ) : (
              "Create Tier"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TierForm;
