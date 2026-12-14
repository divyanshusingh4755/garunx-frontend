import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Shield, Lock } from "lucide-react";
import { toast } from "react-hot-toast";
import { fetchUserAccess, fetchAllRoles, assignRolesToUser, removeRoleFromUser, removeAllRolesFromUser } from "../../../services/rbacServices";
import { getUserById } from "../../../services/userServices";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import commonStyles from "../../../styles/manageLayout.module.css";

const getId = (entity) => {
    if (!entity) return "";

    if (typeof entity === "string") {
        return entity;
    }

    return entity._id?.$oid || entity._id || entity.$oid || entity.id || "";
};

const isSystemSuperAdmin = (roles) =>
    roles.some((role) => role.isSystem === true && role.isActive === true && role.key === "SUPER_ADMIN");

const getPermissions = (roles) => {
    const permissions = new Map();
    roles.forEach((role) => {
        if (role.isActive !== true) return;

        (role.permissions || []).forEach((permission) => {
            if (permission?.isActive === true && permission.key) {
                permissions.set(permission.key, permission);
            }
        });
    });

    return [...permissions.values()].sort((a, b) => a.key.localeCompare(b.key));
};

const AdminAccessModal = ({ admin, actorId, onClose }) => {
    const queryClient = useQueryClient();
    const userId = getId(admin);
    const [activeTab, setActiveTab] = useState("roles");
    const [selectedRoleIdsOverride, setSelectedRoleIdsOverride] = useState(null);
    const [errorMessage, setErrorMessage] = useState("");

    // Fetch current administrator record. This includes inactive assigned roles.
    const adminQuery = useQuery({
        queryKey: ["adminRoleRecord", userId],
        queryFn: () => getUserById(userId),
        enabled: Boolean(userId),
        retry: false,
        staleTime: 0,
    });

    // Fetch target administrator's effective access.
    const accessQuery = useQuery({
        queryKey: ["adminAccess", userId],
        queryFn: () => fetchUserAccess(userId),
        enabled: Boolean(userId),
        retry: false,
        staleTime: 0,
    });

    // Fetch logged-in administrator's access.
    const actorQuery = useQuery({
        queryKey: ["adminAccess", actorId],
        queryFn: () => fetchUserAccess(actorId),
        enabled: Boolean(actorId),
        retry: false,
        staleTime: 0,
    });

    // Fetch all role definitions, including inactive roles.
    const rolesQuery = useQuery({
        queryKey: ["admin_role_directory"],
        queryFn: async () => {
            const roles = [];
            let page = 1;
            let totalPages = 1;

            do {
                const response = await fetchAllRoles({ page, limit: 100 });
                roles.push(...(response.data || []));
                totalPages = response.pagination?.totalPages || 1;
                page += 1;
            } while (page <= totalPages);
            return roles;
        },
        retry: false,
    });

    const roleDirectory = rolesQuery.data || [];
    const adminRecord = adminQuery.data?.data || adminQuery.data;
    const assignedRoleIds = useMemo(() => (adminRecord?.rbacRoles || []).map(getId).filter(Boolean), [adminRecord]);
    const activeRoles = accessQuery.data?.data?.rbacRoles || [];
    const actorRoles = actorQuery.data?.data?.rbacRoles || [];
    const permissions = getPermissions(activeRoles);
    const actorPermissions = getPermissions(actorRoles);
    const isSuperAdmin = isSystemSuperAdmin(activeRoles);
    const actorCanManage = isSystemSuperAdmin(actorRoles) || actorPermissions.some((permission) => permission.key === "rbac.manage");
    const isSelf = Boolean(actorId) && String(actorId).toLowerCase() === String(userId).toLowerCase();
    const assignedRoles = assignedRoleIds.map((id) => roleDirectory.find((role) => getId(role) === id) || { _id: id, name: id, unknown: true });
    const hasSystemRole = assignedRoles.some((role) => role.isSystem === true);
    const hasUnknownRole = assignedRoles.some((role) => role.unknown === true);
    const canManage = Boolean(actorId) && actorQuery.isSuccess && actorCanManage && adminQuery.isSuccess && accessQuery.isSuccess && rolesQuery.isSuccess && adminRecord?.role === "ADMIN" && !isSelf && !hasSystemRole && !hasUnknownRole && !isSuperAdmin;
    const availableRoles = roleDirectory.filter((role) => role.isActive === true && role.isSystem !== true);
    const initialized = adminQuery.isSuccess;
    const selectedRoleIds = selectedRoleIdsOverride ?? assignedRoleIds;
    const hasChanges = [...selectedRoleIds].sort().join(",") !== [...assignedRoleIds].sort().join(",");

    const refreshAccess = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["admin_users"] }),
            queryClient.invalidateQueries({ queryKey: ["adminAccess", userId] }),
            queryClient.invalidateQueries({ queryKey: ["adminRoleRecord", userId] }),
            queryClient.invalidateQueries({ queryKey: ["user", userId] }),
        ]);
        setSelectedRoleIdsOverride(null);
    };

    const saveMutation = useMutation({
        mutationFn: async (roleIds) => {
            if (!canManage) {
                throw new Error("You cannot manage this administrator's roles");
            }

            if (roleIds.length === 0) {
                return removeAllRolesFromUser(userId);
            }

            return assignRolesToUser({ userId, roles: roleIds });
        },
        retry: false,
        onSuccess: async () => {
            setErrorMessage("");
            await refreshAccess();
            toast.success("Administrator roles updated successfully");
        },
        onError: (error) => {
            setErrorMessage(error?.response?.data?.message || error?.message || "Unable to update administrator roles");
        },
    });

    const removeMutation = useMutation({
        mutationFn: async (roleId) => {
            if (!canManage) {
                throw new Error("Role management is not allowed");
            }

            return removeRoleFromUser({ userId, roleId });
        },
        retry: false,
        onSuccess: async () => {
            setErrorMessage("");
            await refreshAccess();
            toast.success("Role removed successfully");
        },
        onError: (error) => {
            setErrorMessage(error?.response?.data?.message || error?.message || "Unable to remove role");
        },
    });

    const isBusy = saveMutation.isPending || removeMutation.isPending;

    const toggleRole = (roleId) => {
        if (!canManage || isBusy) return;

        setErrorMessage("");
        setSelectedRoleIdsOverride((previous) => {
            const current = previous ?? assignedRoleIds;
            return current.includes(roleId) ? current.filter((id) => id !== roleId) : [...current, roleId];
        });
    };

    const handleSave = () => {
        if (!canManage || isBusy || !hasChanges) {
            return;
        }

        const invalidRole = selectedRoleIds.some(
            (id) => !availableRoles.some((role) => getId(role) === id),
        );

        if (invalidRole) {
            setErrorMessage("Remove inactive or unavailable roles before saving.");
            return;
        }

        if (selectedRoleIds.length === 0 && !window.confirm("Remove all roles from this administrator?")) {
            return;
        }

        setErrorMessage("");
        saveMutation.mutate(selectedRoleIds);
    };

    const handleRemoveRole = (role) => {
        if (!canManage || isBusy || role.isSystem || hasChanges) {
            return;
        }

        if (!window.confirm(`Remove ${role.name} from this administrator?`)) {
            return;
        }

        removeMutation.mutate(getId(role));
    };

    const isLoading = adminQuery.isLoading || accessQuery.isLoading || rolesQuery.isLoading || actorQuery.isLoading;
    const queryError = adminQuery.error || accessQuery.error || rolesQuery.error;
    const closeModal = () => {
        if (isBusy) return;

        if (hasChanges && initialized && !window.confirm("Discard unsaved role changes?")) {
            return;
        }
        onClose();
    };

    return (
        <Modal
            isOpen={Boolean(admin)}
            onClose={closeModal}
            title="Manage Administrator Access"
            maxWidth="750px"
        >
            <div
                style={{
                    background: "#f8fafc",
                    padding: "16px",
                    borderRadius: "8px",
                    marginBottom: "20px",
                }}
            >
                <h3 style={{ margin: "0 0 6px" }}>
                    {admin?.fullName || "Administrator"}
                </h3>

                <span style={{ color: "#64748b" }}>{admin?.email || "—"}</span>
            </div>

            {isLoading ? (
                <Loader text="Loading Administrator Access..." />
            ) : queryError ? (
                <div role="alert">
                    {queryError?.response?.data?.message || queryError.message || "Unable to load administrator access"}
                </div>
            ) : (
                <>
                    <div className={commonStyles.tabs}>
                        {[
                            {
                                key: "roles",
                                label: "Assigned Roles",
                            },
                            {
                                key: "permissions",
                                label: "Effective Permissions",
                            },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                className={activeTab === tab.key ? commonStyles.tabActive : commonStyles.tab}
                                onClick={() => setActiveTab(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {!canManage && (
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                padding: "12px",
                                margin: "16px 0",
                                background: "#fff4df",
                                color: "#a66b00",
                                borderRadius: "6px",
                                fontSize: "13px",
                            }}
                        >
                            <Lock size={18} />
                            {hasSystemRole || isSuperAdmin ? "System administrator roles are protected." : isSelf ? "You cannot modify your own roles." : "Role management is unavailable. Read-only access."}
                        </div>
                    )}

                    {activeTab === "roles" && (
                        <div style={{ marginTop: "20px" }}>
                            <h4>Currently Assigned Roles</h4>
                            {assignedRoles.length === 0 && (
                                <p style={{ color: "#64748b" }}>No roles assigned.</p>
                            )}

                            {assignedRoles.map((role) => (
                                <div
                                    key={getId(role)}
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        padding: "12px",
                                        marginBottom: "8px",
                                        border: "1px solid #e2e8f0",
                                        borderRadius: "6px",
                                    }}
                                >
                                    <div>
                                        <strong>{role.name}</strong>
                                        {role.isActive === false && (
                                            <small
                                                style={{
                                                    marginLeft: "8px",
                                                    color: "#a66b00",
                                                }}
                                            >
                                                Inactive
                                            </small>
                                        )}

                                        {role.isSystem && (
                                            <small
                                                style={{
                                                    marginLeft: "8px",
                                                    color: "#64748b",
                                                }}
                                            >
                                                System Role
                                            </small>
                                        )}
                                    </div>

                                    {canManage && (
                                        <button
                                            type="button"
                                            className={commonStyles.secondaryBtn}
                                            disabled={isBusy || hasChanges || role.isSystem}
                                            onClick={() => handleRemoveRole(role)}
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            ))}

                            {canManage && (
                                <>
                                    <h4 style={{ marginTop: "24px" }}>Assign Roles</h4>
                                    <p
                                        style={{
                                            color: "#64748b",
                                            fontSize: "13px",
                                        }}
                                    >
                                        Select all roles that this administrator should retain.
                                    </p>

                                    <div
                                        style={{
                                            maxHeight: "300px",
                                            overflowY: "auto",
                                        }}
                                    >
                                        {availableRoles.map((role) => {
                                            const roleId = getId(role);
                                            return (
                                                <label
                                                    key={roleId}
                                                    style={{
                                                        display: "flex",
                                                        alignItems: "flex-start",
                                                        gap: "12px",
                                                        padding: "14px",
                                                        marginBottom: "8px",
                                                        border: "1px solid #e2e8f0",
                                                        borderRadius: "6px",
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedRoleIds.includes(roleId)}
                                                        disabled={isBusy}
                                                        onChange={() => toggleRole(roleId)}
                                                    />
                                                    <div>
                                                        <strong>{role.name}</strong>
                                                        <p
                                                            style={{
                                                                margin: "4px 0 0",
                                                                color: "#64748b",
                                                                fontSize: "12px",
                                                            }}
                                                        >
                                                            {role.description || role.key}
                                                        </p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>

                                    <div
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            marginTop: "20px",
                                        }}
                                    >
                                        <span style={{ fontSize: "13px" }}>
                                            {selectedRoleIds.length} roles selected
                                        </span>

                                        <div
                                            style={{
                                                display: "flex",
                                                gap: "10px",
                                            }}
                                        >
                                            <button
                                                type="button"
                                                className={commonStyles.secondaryBtn}
                                                disabled={isBusy}
                                                onClick={() => {
                                                    setSelectedRoleIdsOverride(assignedRoleIds);

                                                    setErrorMessage("");
                                                }}
                                            >
                                                Reset
                                            </button>

                                            <button
                                                type="button"
                                                className={commonStyles.primaryBtn}
                                                disabled={isBusy || !hasChanges || !initialized}
                                                onClick={handleSave}
                                            >
                                                {isBusy ? "Saving..." : "Save Roles"}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === "permissions" && (
                        <div style={{ marginTop: "20px" }}>
                            {isSuperAdmin ? (
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "12px",
                                        padding: "16px",
                                        background: "#eef4ff",
                                        borderRadius: "8px",
                                    }}
                                >
                                    <Shield size={28} />

                                    <div>
                                        <strong>Super Administrator</strong>

                                        <p style={{ margin: "6px 0 0" }}>
                                            Bypasses explicit RBAC permission checks.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <h4>Effective Permissions ({permissions.length})</h4>
                                    {permissions.length === 0 && (
                                        <p style={{ color: "#64748b" }}>
                                            No active permissions assigned.
                                        </p>
                                    )}

                                    <div
                                        style={{
                                            maxHeight: "350px",
                                            overflowY: "auto",
                                        }}
                                    >
                                        {permissions.map((permission) => (
                                            <div
                                                key={permission.key}
                                                style={{
                                                    padding: "12px",
                                                    borderBottom: "1px solid #e2e8f0",
                                                }}
                                            >
                                                <strong>{permission.name || permission.key}</strong>
                                                <div
                                                    style={{
                                                        fontSize: "12px",
                                                        color: "#64748b",
                                                        marginTop: "4px",
                                                    }}
                                                >
                                                    {permission.key}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                    {errorMessage && (
                        <div
                            role="alert"
                            style={{
                                background: "#fef2f2",
                                color: "#b91c1c",
                                padding: "12px",
                                marginTop: "16px",
                                borderRadius: "6px",
                            }}
                        >
                            {errorMessage}
                        </div>
                    )}
                </>
            )}
        </Modal>
    );
};

export default AdminAccessModal;
