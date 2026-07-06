import React, { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { createPolicy, updatePolicy } from "../../services/policyServices";
import styles from "./policy.module.css";
import { Loader2 } from "lucide-react";

const PolicyForm = ({ editData, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    type: "TERMS",
    title: "",
    content: "",
    isActive: true,
  });

  useEffect(() => {
    if (editData) {
      setFormData({
        type: editData.type || "TERMS",
        title: editData.title || "",
        content: editData.content || "",
        isActive: editData.isActive !== false,
      });
    }
  }, [editData]);

  const createMutation = useMutation({
    mutationFn: createPolicy,
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updatePolicy(editData._id?.$oid || editData._id, payload),
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editData) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate({ ...formData, status: true, isActive: true });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.field}>
          <label>Policy Type *</label>
          <select
            value={formData.type}
            onChange={(e) =>
              setFormData({ ...formData, type: e.target.value })
            }
            required
          >
            <option value="TERMS">Terms and Conditions</option>
            <option value="PRIVACY">Privacy Policy</option>
            <option value="REFUND">Refund Policy</option>
          </select>
        </div>

        <div className={styles.field}>
          <label>Title *</label>
          <input
            type="text"
            placeholder="Enter policy title"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            required
          />
        </div>

        <div className={styles.field}>
          <label>Content (HTML/Text) *</label>
          <textarea
            placeholder="Enter policy content (HTML supported)"
            value={formData.content}
            onChange={(e) =>
              setFormData({ ...formData, content: e.target.value })
            }
            required
          />
        </div>

        <div className={styles.formActions}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isPending || !formData.title || !formData.content}
          >
            {isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                {editData ? "Updating..." : "Saving..."}
              </>
            ) : (
              <>{editData ? "Update Policy" : "Save Policy"}</>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PolicyForm;
