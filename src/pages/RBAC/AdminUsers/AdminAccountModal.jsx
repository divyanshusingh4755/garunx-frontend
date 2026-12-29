import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

import Modal from "../../../components/UI/Modal/Modal";
import commonStyles from "../../../styles/manageLayout.module.css";
import { usePermission } from "../../../hooks/usePermission";

import {
    updateAdminProfile,
    updateAdminStatus,
} from "../../../services/userServices";

const AdminAccountModal = ({
    admin,
    mode,
    actorId,
    onClose,
    onSuccess,
}) => {
    const { canAccess } = usePermission();

    const [fullName, setFullName] = useState(
        admin.fullName || ""
    );

    const adminId = String(
        admin._id?.$oid ||
        admin._id ||
        admin.id ||
        ""
    );

    const isEdit = mode === "edit";

    const nextStatus = admin.isActive === false;

    const isProtected =
        admin.isProtectedAdmin !== false;

    const isSelf =
        String(actorId || "") === adminId;

    const canSubmit =
        canAccess("admin.read") &&
        !isProtected &&
        (
            isEdit
                ? canAccess("admin.update")
                : canAccess("admin.status") &&
                !isSelf &&
                typeof admin.isActive === "boolean"
        );

    const mutation = useMutation({
        mutationFn: () => {
            if (!canSubmit) {
                throw new Error(
                    "You cannot modify this administrator"
                );
            }

            if (isEdit) {
                return updateAdminProfile(
                    adminId,
                    fullName.trim()
                );
            }

            return updateAdminStatus(
                adminId,
                nextStatus
            );
        },

        onSuccess: async (response) => {
            toast.success(
                response?.message ||
                "Administrator updated successfully"
            );

            await onSuccess?.();

            onClose();
        },

        onError: (error) => {
            toast.error(
                error?.response?.data?.message ||
                error?.message ||
                "Failed to update administrator"
            );
        },
    });

    const handleSubmit = (event) => {
        event.preventDefault();

        if (
            mutation.isPending ||
            !canSubmit
        ) {
            return;
        }

        if (
            isEdit &&
            (
                fullName.trim().length < 2 ||
                fullName.trim().length > 100
            )
        ) {
            toast.error(
                "Full name must contain between 2 and 100 characters"
            );

            return;
        }

        mutation.mutate();
    };

    const title = isEdit
        ? "Edit Administrator"
        : nextStatus
            ? "Activate Administrator"
            : "Deactivate Administrator";

    return (
        <Modal
            isOpen={true}
            onClose={() => {
                if (!mutation.isPending) {
                    onClose();
                }
            }}
            title={title}
            maxWidth="500px"
        >
            <form onSubmit={handleSubmit}>
                <div
                    style={{
                        padding: "16px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        marginBottom: "20px",
                    }}
                >
                    <strong>
                        {admin.fullName || "Administrator"}
                    </strong>

                    <p
                        style={{
                            marginTop: "6px",
                            fontSize: "13px",
                            color: "#64748b",
                        }}
                    >
                        {admin.email || "—"}
                    </p>
                </div>

                {!canSubmit ? (
                    <p
                        role="alert"
                        style={{ color: "#c0392b" }}
                    >
                        You are not authorized to modify
                        this administrator.
                    </p>
                ) : isEdit ? (
                    <div>
                        <label
                            htmlFor="admin-full-name"
                            style={{
                                display: "block",
                                marginBottom: "8px",
                                fontWeight: 500,
                            }}
                        >
                            Full Name
                        </label>

                        <input
                            id="admin-full-name"
                            type="text"
                            value={fullName}
                            onChange={event =>
                                setFullName(event.target.value)
                            }
                            required
                            minLength={2}
                            maxLength={100}
                            disabled={mutation.isPending}
                            style={{
                                width: "100%",
                                padding: "11px 12px",
                                border: "1px solid #cbd5e1",
                                borderRadius: "6px",
                                boxSizing: "border-box",
                            }}
                        />

                        <p
                            style={{
                                color: "#64748b",
                                fontSize: "12px",
                                marginTop: "10px",
                            }}
                        >
                            Email, phone number, password and
                            RBAC roles cannot be changed here.
                        </p>
                    </div>
                ) : (
                    <div>
                        <p>
                            Are you sure you want to{" "}
                            {nextStatus
                                ? "activate"
                                : "deactivate"}{" "}
                            this administrator?
                        </p>

                        {!nextStatus && (
                            <div
                                style={{
                                    marginTop: "16px",
                                    padding: "12px",
                                    borderRadius: "6px",
                                    background: "#fff4e5",
                                    color: "#92400e",
                                    fontSize: "13px",
                                }}
                            >
                                All active sessions will be revoked.
                                The administrator will no longer
                                be able to access the application.
                            </div>
                        )}
                    </div>
                )}

                <div
                    style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: "10px",
                        marginTop: "24px",
                    }}
                >
                    <button
                        type="button"
                        className={commonStyles.secondaryBtn}
                        disabled={mutation.isPending}
                        onClick={onClose}
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={
                            mutation.isPending ||
                            !canSubmit
                        }
                        style={{
                            padding: "10px 18px",
                            border: "none",
                            borderRadius: "6px",
                            background:
                                !isEdit && !nextStatus
                                    ? "#dc2626"
                                    : "#1089cb",
                            color: "#fff",
                            cursor:
                                mutation.isPending ||
                                    !canSubmit
                                    ? "not-allowed"
                                    : "pointer",
                            opacity:
                                mutation.isPending ||
                                    !canSubmit
                                    ? 0.6
                                    : 1,
                        }}
                    >
                        {mutation.isPending
                            ? "Processing..."
                            : isEdit
                                ? "Save Changes"
                                : nextStatus
                                    ? "Activate"
                                    : "Deactivate"}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default AdminAccountModal;