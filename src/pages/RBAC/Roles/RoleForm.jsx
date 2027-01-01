import { usePermission } from "../../../hooks/usePermission";
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, AlignLeft, Shield, Key } from "lucide-react";
import {
  createRole,
  updateRole,
  fetchRolePermissionOptions,
  assignPermissionsToRole,
} from "../../../services/rbacServices";
import styles from "./roles.module.css";
import { toast } from "react-hot-toast";

const RoleForm = ({ editData, onClose, onSuccess }) => {
  const { canAccess, isSuperAdmin } = usePermission();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: editData?.name || "",
    key: editData?.key || "",
    description: editData?.description || "",
    permissions:
      editData?.permissions?.map((p) =>
        typeof p === "string" ? p : p._id?.$oid || p._id || p.id,
      ) || [],
  });

  const {
    data: permissionsResponse,
    isLoading: permsLoading,
    isError: permsError,
  } = useQuery({
    queryKey: ["permissions_for_role"],
    queryFn: fetchRolePermissionOptions,
    retry: false,
  });

  const allPermissions = Array.isArray(permissionsResponse)
    ? permissionsResponse
    : permissionsResponse?.data || [];

  const mutation = useMutation({
    mutationFn: async (data) => {
      const payload = {
        name: data.name.trim(),
        key: data.key.trim(),
        description: data.description.trim(),
      };

      let roleId;
      let result;
      if (editData?._id) {
        roleId = editData._id?.$oid || editData._id;
        result = await updateRole({ id: roleId, payload });
      } else {
        result = await createRole({ ...payload, permissions: data.permissions });
        roleId =
          result?.data?._id?.$oid ||
          result?.data?._id ||
          result?.data?.id ||
          result?._id ||
          result?.id;
      }

      // Role creation already accepts the complete permission array.
      if (roleId && editData?._id) {
        await assignPermissionsToRole({
          id: roleId,
          permissions: data.permissions,
          originalPermissions:
            editData.permissions?.map((p) =>
              typeof p === "string" ? p : p._id?.$oid || p._id || p.id,
            ) || [],
        });
      }

      if (result?.success !== true)
        throw new Error(result?.message || "Role change was not confirmed.");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
      toast.success(editData?._id ? "Role updated successfully" : "Role created successfully");
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      toast.error(err?.response?.data?.message || err?.message || "Something went wrong");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      !(canAccess("rbac.manage") && isSuperAdmin) ||
      permsLoading ||
      permsError ||
      mutation.isPending
    )
      return;
    if (!formData.name || !formData.key) {
      return toast.error("Name and Key are required");
    }
    mutation.mutate(formData);
  };

  const handlePermissionToggle = (permId) => {
    setFormData((prev) => {
      const perms = prev.permissions;
      if (perms.includes(permId)) {
        return { ...prev, permissions: perms.filter((p) => p !== permId) };
      } else {
        return { ...prev, permissions: [...perms, permId] };
      }
    });
  };

  return (
    <div className={styles.formContainer} data-compact-form>
      <form onSubmit={handleSubmit}>
        <div
          className={styles.formGrid}
          data-form-grid
          style={editData ? { gridTemplateColumns: "1fr", gap: "20px" } : undefined}
        >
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
                  <Shield size={14} /> ROLE NAME
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Admin Role"
                  aria-label="Role name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>

              <div className={styles.field} data-form-field>
                <label>
                  <Key size={14} /> ROLE KEY
                </label>
                <input
                  type="text"
                  value={formData.key}
                  onChange={(e) => setFormData({ ...formData, key: e.target.value.toUpperCase() })}
                  placeholder="e.g. ADMIN_ROLE"
                  aria-label="Role key"
                  pattern="[A-Z][A-Z0-9_]*"
                  required
                />
              </div>
            </div>

            <div className={styles.field} data-form-field>
              <label>
                <AlignLeft size={14} /> DESCRIPTION
              </label>
              <textarea
                rows="2"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                maxLength={500}
                placeholder="Enter role description..."
              />
            </div>

            <div className={styles.field} data-form-field>
              <label style={editData ? { marginBottom: "10px", display: "block" } : undefined}>
                <Shield size={14} /> ASSIGN PERMISSIONS
              </label>
              {permsError ? (
                <p role="alert">
                  Unable to load the permission catalogue. Reopen the form to retry.
                </p>
              ) : permsLoading ? (
                <Loader2 size={20} className="gx-spin" />
              ) : (
                <div
                  data-permission-list
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                    gap: "10px",
                    maxHeight: "200px",
                    overflowY: "auto",
                    padding: "10px",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    background: "#fafafa",
                  }}
                >
                  {allPermissions.map((perm) => (
                    <label
                      key={perm._id?.$oid || perm._id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.permissions.includes(perm._id?.$oid || perm._id)}
                        disabled={
                          mutation.isPending ||
                          (perm.isActive === false &&
                            !formData.permissions.includes(perm._id?.$oid || perm._id))
                        }
                        onChange={() => handlePermissionToggle(perm._id?.$oid || perm._id)}
                      />
                      {perm.name}
                      {perm.isActive === false ? " (inactive)" : ""}
                    </label>
                  ))}
                  {allPermissions.length === 0 && (
                    <span style={{ color: "#777" }}>No permissions found.</span>
                  )}
                </div>
              )}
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
          <button
            type="submit"
            disabled={mutation.isPending || permsLoading || permsError}
            className={styles.submitBtn}
          >
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update Role"
            ) : (
              "Create Role"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RoleForm;
