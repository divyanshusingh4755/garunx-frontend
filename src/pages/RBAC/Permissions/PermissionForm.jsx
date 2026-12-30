import { usePermission } from "../../../hooks/usePermission";
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, AlignLeft, Shield, Layers } from "lucide-react";
import { createPermission, updatePermission } from "../../../services/rbacServices";
import styles from "./permissions.module.css";
import { toast } from "react-hot-toast";

const PermissionForm = ({ editData, onClose, onSuccess }) => {
  const { canAccess, isSuperAdmin } = usePermission();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: editData?.name || "",
    key: editData?.key || "",
    description: editData?.description || "",
    module: editData?.module || "",
  });

  const mutation = useMutation({
    mutationFn: (data) =>
      editData?._id
        ? updatePermission({ id: editData._id?.$oid || editData._id, payload: data })
        : createPermission(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["permissions"] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
      toast.success(
        editData?._id ? "Permission updated successfully" : "Permission created successfully",
      );
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || "Something went wrong");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!(canAccess("rbac.manage") && isSuperAdmin)) return;
    if (
      !formData.name ||
      !formData.module ||
      !/^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*)+$/.test(formData.key.trim())
    ) {
      return toast.error("Name, module and a valid permission key are required");
    }
    mutation.mutate({ ...formData, key: formData.key.trim() });
  };

  return (
    <div className={styles.formContainer} data-compact-form>
      <form onSubmit={handleSubmit}>
        <div
          className={styles.formGrid}
          data-form-grid
          style={editData ? { gridTemplateColumns: "1fr", gap: "20px" } : undefined}
        >
          {/* Full Width Column */}
          <div
            className={styles.inputsColumn}
            data-form-column
            style={editData ? { display: "flex", flexDirection: "column", gap: "15px" } : undefined}
          >
            <div
              className={styles.fieldRow}
              data-form-row="pair"
              style={
                editData
                  ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }
                  : undefined
              }
            >
              <div className={styles.field} data-form-field>
                <label>
                  <Shield size={14} /> PERMISSION NAME
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. USER_CREATE"
                  required
                />
              </div>

              <div className={styles.field} data-form-field>
                <label>
                  <Layers size={14} /> MODULE
                </label>
                <input
                  type="text"
                  value={formData.module}
                  onChange={(e) => setFormData({ ...formData, module: e.target.value })}
                  placeholder="e.g. finance"
                  required
                />
              </div>
            </div>

            <div className={styles.field} data-form-field>
              <label>
                <Shield size={14} /> PERMISSION KEY
              </label>
              <input
                type="text"
                value={formData.key}
                onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                placeholder="e.g. finance.wallet_read"
                required
              />
            </div>

            <div className={styles.field} data-form-field>
              <label>
                <AlignLeft size={14} /> DESCRIPTION
              </label>
              <textarea
                rows="4"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                placeholder="Enter permission description..."
              />
            </div>
          </div>
        </div>

        <div
          className={styles.formActions}
          data-form-actions
          style={editData ? { marginTop: "20px" } : undefined}
        >
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className={styles.submitBtn}>
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update Permission"
            ) : (
              "Create Permission"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PermissionForm;
