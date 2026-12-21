import { usePermission } from "../../hooks/usePermission";
import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { createPolicy, updatePolicy } from "../../services/policyServices";
import styles from "./policy.module.css";
import { Loader2 } from "lucide-react";
import RichTextEditor from "../../components/UI/RichTextEditor";

const PolicyForm = ({ editData, onClose, onSuccess }) => {
  const { canAccess } = usePermission();
  const [formData, setFormData] = useState(() => ({
    type: editData?.type || "TERMS",
    userType: editData?.userType || "User",
    title: editData?.title || "",
    content: editData?.content || "",
  }));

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
    if (!(canAccess(editData?._id ? "policy.update" : "policy.create"))) return;
    if (editData) {
      updateMutation.mutate({ title: formData.title, content: formData.content });
    } else {
      createMutation.mutate(formData);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className={styles.formContainer} data-compact-form>
      <form onSubmit={handleSubmit} className={styles.formGrid} data-form-grid>
        <div data-form-row="pair" style={editData ? { display: "flex", gap: "15px" } : undefined}>
          <div className={styles.field} data-form-field style={{ flex: 1 }}>
            <label>Policy Type *</label>
            <select
              value={formData.type}
              disabled={Boolean(editData) || isPending}
              title={editData ? "Policy type cannot be changed after creation" : undefined}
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

          <div className={styles.field} data-form-field style={{ flex: 1 }}>
            <label>User Type *</label>
            <select
              value={formData.userType}
              disabled={Boolean(editData) || isPending}
              title={editData ? "User type cannot be changed after creation" : undefined}
              onChange={(e) =>
                setFormData({ ...formData, userType: e.target.value })
              }
              required
            >
              <option value="User">User</option>
              <option value="Coordinator">Coordinator</option>
            </select>
          </div>
        </div>

        <div className={styles.field} data-form-field>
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

        <div className={styles.field} data-form-field>
          <label>Content *</label>
          <RichTextEditor
            value={formData.content}
            onChange={(newContent) =>
              setFormData({ ...formData, content: newContent })
            }
          />
        </div>

        <div className={styles.formActions} data-form-actions>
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
