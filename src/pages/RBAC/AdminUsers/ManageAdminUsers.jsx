import useListingSelection from "../../../components/UI/Table/useListingSelection";
import listing from "../../../styles/listing.module.css";
import React, { useState, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  RefreshCw,
  Eye,
  Download,
  Settings2,
  X,
  Pencil,
  Power,
} from "lucide-react";
import { fetchAdminUsers } from "../../../services/userServices";
import { fetchAllRoles } from "../../../services/rbacServices";
import PermissionGuard from "../../../components/RBAC/PermissionGuard";
import Modal from "../../../components/UI/Modal/Modal";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import { ShieldCheck } from "lucide-react";
import { AuthContext } from "../../../context/authContext";
import AdminAccessModal from "./AdminAccessModal";
import AdminAccountModal from "./AdminAccountModal";
import commonStyles from "../../../styles/manageLayout.module.css";
import SearchInput from "../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../hooks/useDebouncedSearch";
import { usePermission } from "../../../hooks/usePermission";

const PAGE_LIMIT = 17;

const STATUS_TABS = [
  { label: "All Administrators", value: "ALL" },
  { label: "Active", value: "ACTIVE" },
  { label: "Inactive", value: "INACTIVE" },
];

const COLUMN_CONFIG = {
  fullName: {
    header: "NAME",
    key: "fullName",
    sortable: true,
  },

  email: {
    header: "EMAIL ADDRESS",
    key: "email",
    sortable: true,
  },

  phoneNumber: {
    header: "PHONE NUMBER",
    key: "phoneNumber",
  },

  rbacRoles: {
    header: "RBAC ROLES",
    key: "rbacRoles",
  },

  isActive: {
    header: "ACCOUNT STATUS",
    key: "isActive",
  },

  createdAt: {
    header: "CREATED ON",
    key: "createdAt",
    sortable: true,
  },
};

const getEntityId = (entity) => {
  if (!entity) return "";

  if (typeof entity === "string") {
    return entity;
  }

  return (entity._id?.$oid || entity._id || entity.$oid || entity.id || "");
};

const getTokenUserId = (token) => {
  try {
    if (!token) return null;
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(payload));
    return decoded.userId || null;
  } catch {
    return null;
  }
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const AccountStatus = ({ isActive }) => {
  const active = isActive === true;
  const inactive = isActive === false;

  return (
    <span
      style={{
        display: "inline-block",
        padding: "5px 10px",
        borderRadius: "6px",
        fontSize: "12px",
        fontWeight: 500,
        background: active ? "#e6f8f1" : inactive ? "#fdecec" : "#f1f5f9",
        color: active ? "#00875a" : inactive ? "#c0392b" : "#64748b",
      }}
    >
      {active ? "Active" : inactive ? "Inactive" : "Unknown"}
    </span>
  );
};

const DetailField = ({ label, children }) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: "20px",
      padding: "12px 0",
      borderBottom: "1px solid #eef2f6",
      fontSize: "13px",
    }}
  >
    <span style={{ color: "#64748b" }}>
      {label}
    </span>

    <span
      style={{
        color: "#1b2559",
        fontWeight: 500,
        textAlign: "right",
        overflowWrap: "anywhere",
      }}
    >
      {children ?? "—"}
    </span>
  </div>
);

const ManageAdminUsers = () => {
  const {
    canAccess,
    isSuperAdmin,
  } = usePermission();

  const canReadAdmins =
    canAccess("admin.read");

  const canExportAdmins =
    canReadAdmins &&
    canAccess("admin.export");

  const canReadRoles =
    canAccess("rbac.read");

  const canManageAccess =
    isSuperAdmin &&
    canAccess("rbac.manage");
  const canUpdateAdmins =
    canReadAdmins &&
    canAccess("admin.update");

  const canChangeAdminStatus =
    canReadAdmins &&
    canAccess("admin.status");
  const [status, setStatus] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const { search, debouncedSearch, setSearch, submitSearch } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [showColManager, setShowColManager] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState(["fullName", "email", "phoneNumber", "rbacRoles", "isActive", "createdAt"]);
  const [sortConfig, setSortConfig] = useState({ key: "fullName", direction: "asc" });
  const { token } = useContext(AuthContext);
  const actorId = getTokenUserId(token);
  const [accessAdmin, setAccessAdmin] = useState(null);
  const [accountModal, setAccountModal] = useState(null);

  const {
    data: response,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "admin_users",
      currentPage,
      debouncedSearch,
      status,
      sortConfig.key,
      sortConfig.direction,
    ],

    queryFn: async () => {
      const params = {
        limit: PAGE_LIMIT,
        search: debouncedSearch || undefined,
        isActive:
          status === "ACTIVE"
            ? true
            : status === "INACTIVE"
              ? false
              : undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      };

      const result = await fetchAdminUsers({
        ...params,
        page: currentPage,
      });

      const resultTotalPages = Math.max(
        result?.pagination?.pages || 1,
        1
      );

      if (currentPage > resultTotalPages) {
        return fetchAdminUsers({
          ...params,
          page: resultTotalPages,
        });
      }

      return result;
    },

    enabled: canReadAdmins,
    retry: false,
  });

  // Fetch role definitions for display.
  const {
    data: roles,
    isError: rolesError,
  } = useQuery({
    queryKey: ["admin_role_directory"],

    queryFn: async () => {
      const result = [];
      let page = 1;
      let totalPages = 1;

      do {
        const response = await fetchAllRoles({
          page,
          limit: 100,
        });

        result.push(
          ...(Array.isArray(response?.data)
            ? response.data
            : [])
        );

        totalPages =
          response?.pagination?.totalPages ??
          response?.pagination?.pages ??
          1;

        page += 1;
      } while (page <= totalPages);

      return result;
    },

    enabled: canReadRoles,
    staleTime: 60 * 1000,
    retry: false,
  });

  const admins = Array.isArray(response?.data) ? response.data : [];
  const pagination = response?.pagination || {};
  const totalItems = pagination.total || 0;
  const totalPages = Math.max(pagination.pages || 1, 1);
  const pageToFetch = response && currentPage > totalPages ? totalPages : currentPage;

  const getRoleNames = (admin) => {
    const assignedRoles = Array.isArray(admin?.rbacRoles) ? admin.rbacRoles : [];
    return assignedRoles.map((role) => {
      const roleId = getEntityId(role);
      const matchedRole = (roles || []).find((item) => getEntityId(item) === roleId);

      const roleName = role?.name || matchedRole?.name || roleId || "Unknown role";
      const inactive = role?.isActive === false || matchedRole?.isActive === false;
      return inactive ? `${roleName} (Inactive)` : roleName;
    });
  };

  const renderRoles = (admin) => {
    const names = getRoleNames(admin);

    if (names.length === 0) {
      return (
        <span
          style={{
            color: "#a66b00",
            background: "#fff4df",
            padding: "5px 9px",
            borderRadius: "6px",
            fontSize: "12px",
          }}
        >
          Not Assigned
        </span>
      );
    }

    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "5px",
        }}
      >
        {names.map((name, index) => (
          <span
            key={`${name}-${index}`}
            style={{
              background: "#eef4ff",
              color: "#2b3674",
              padding: "5px 8px",
              borderRadius: "5px",
              fontSize: "12px",
              overflowWrap: "anywhere",
            }}
          >
            {name}
          </span>
        ))}
      </div>
    );
  };

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    setCurrentPage(1);
  };

  const handleSort = (key) => {
    if (!COLUMN_CONFIG[key]?.sortable) return;

    setSortConfig((previous) => ({
      key,
      direction: previous.key === key && previous.direction === "asc" ? "desc" : "asc",
    }));

    setCurrentPage(1);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((previous) => {
      if (previous.includes(key)) {
        if (previous.length === 1) {
          return previous;
        }

        return previous.filter((item) => item !== key);
      }

      return [...previous, key];
    });
  };

  const selection = useListingSelection(
    admins,

    JSON.stringify([
      pageToFetch,
      debouncedSearch,
      sortConfig,
      status,
    ]),

    isLoading ||
    isFetching ||
    isError ||
    !canExportAdmins
  );

  const handleExport = async () => {
    if (
      !canExportAdmins ||
      selection.disabled ||
      !visibleKeys.length
    ) {
      return;
    }

    await selection.runExport(
      "/auth/export-admin-users",
      "userIds",
      "Admin_Users",
      {
        columns: visibleKeys,
      }
    );
  };

  const columns = visibleKeys.map((key) => {
    const config = { ...COLUMN_CONFIG[key] };

    switch (key) {
      case "fullName":
        config.render = (row) => (
          <button
            type="button"
            onClick={() => setSelectedAdmin(row)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "#1089cb",
              fontWeight: 500,
              fontSize: "13px",
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            {row.fullName || "Unnamed Admin"}
          </button>
        );
        break;

      case "rbacRoles":
        config.render = renderRoles;
        break;

      case "isActive":
        config.render = (row) => (
          <AccountStatus
            isActive={row.isActive}
          />
        );
        break;

      case "createdAt":
        config.render = (row) =>
          formatDate(row.createdAt);
        break;

      default:
        config.render = (row) =>
          row[key] || "—";
    }

    return config;
  });

  columns.push({
    header: "ACTIONS",
    key: "actions",

    render: (row) => {
      const adminId = String(
        getEntityId(row)
      );

      const isProtected =
        row.isProtectedAdmin !== false;

      const isSelf =
        String(actorId || "") === adminId;

      const canEdit =
        canUpdateAdmins &&
        !isProtected;

      const canToggleStatus =
        canChangeAdminStatus &&
        !isProtected &&
        !isSelf &&
        typeof row.isActive === "boolean";

      return (
        <div className={commonStyles.actionBtns}>
          <button
            type="button"
            className={commonStyles.viewBtn}
            title="View Administrator"
            aria-label="View Administrator"
            onClick={() => setSelectedAdmin(row)}
          >
            <Eye size={17} />
          </button>

          {canEdit && (
            <button
              type="button"
              className={commonStyles.viewBtn}
              title="Edit Administrator"
              aria-label="Edit Administrator"
              onClick={() =>
                setAccountModal({
                  admin: row,
                  mode: "edit",
                })
              }
            >
              <Pencil size={17} />
            </button>
          )}

          {canToggleStatus && (
            <button
              type="button"
              className={commonStyles.viewBtn}
              title={
                row.isActive
                  ? "Deactivate Administrator"
                  : "Activate Administrator"
              }
              aria-label={
                row.isActive
                  ? "Deactivate Administrator"
                  : "Activate Administrator"
              }
              style={{
                color: row.isActive
                  ? "#dc2626"
                  : "#16a34a",
              }}
              onClick={() =>
                setAccountModal({
                  admin: row,
                  mode: "status",
                })
              }
            >
              <Power size={17} />
            </button>
          )}

          {canManageAccess && (
            <button
              type="button"
              className={commonStyles.viewBtn}
              title="Manage Administrator Access"
              aria-label="Manage Administrator Access"
              onClick={() => setAccessAdmin(row)}
            >
              <ShieldCheck size={17} />
            </button>
          )}
        </div>
      );
    },
  });


  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>
          Admin Users
        </h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={search}
            onChange={setSearch}
            onSearch={submitSearch}
            ariaLabel="Search administrators"
            className={listing.search}
          />

          <button
            type="button"
            className={commonStyles.secondaryBtn}
            disabled={isFetching || !canReadAdmins}
            onClick={() => {
              if (canReadAdmins) {
                refetch();
              }
            }}
          >
            <RefreshCw size={14} />
            Refresh
          </button>

          <PermissionGuard
            capabilities={[
              "admin.read",
              "admin.export",
            ]}
            match="ALL"
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={
                selection.disabled ||
                !visibleKeys.length
              }
              title={selection.title}
              onClick={handleExport}
            >
              <Download size={14} />

              {selection.label}
            </button>
          </PermissionGuard>

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager((previous) => !previous)}
            >
              <Settings2 size={14} />
              Settings
            </button>

            {showColManager && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />

                <div className={`${commonStyles.colDropdown} ${listing.columnPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <h4>Manage Columns</h4>

                    <X
                      size={16}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>

                  <div className={commonStyles.optionsList}>
                    {Object.entries(COLUMN_CONFIG).map(([key, config]) => (
                      <label
                        key={key}
                        className={commonStyles.colOption}
                      >
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() => toggleColumn(key)}
                        />
                        <span>{config.header}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={commonStyles.tabs}>
        {STATUS_TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={status === item.value ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => handleStatusChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {rolesError && (
        <p
          role="alert"
          style={{
            color: "#a66b00",
            fontSize: "13px",
            padding: "10px 0",
          }}
        >
          Role names could not be loaded. Assigned role IDs are displayed instead.
        </p>
      )}

      <div className={`${commonStyles.card} ${listing.card}`}>
        <div className={listing.tableScroll}>
          {isLoading ? (
            <Loader text="Loading Administrators..." />
          ) : isError ? (
            <div
              className={commonStyles.errorState}
              role="alert"
            >
              <p>
                {error?.response?.data?.message || error?.message || "Failed to load administrators."}
              </p>

              <button
                type="button"
                className={commonStyles.secondaryBtn}
                disabled={isFetching || !canReadAdmins}
                onClick={() => {
                  if (canReadAdmins) {
                    refetch();
                  }
                }}
              >
                Retry
              </button>
            </div>
          ) : (
            <Table
              columns={[selection.column, ...columns]}
              data={admins}
              loading={isFetching}
              sortConfig={sortConfig}
              onSort={handleSort}
            />
          )}
        </div>

        {!isLoading && !isError && (
          <div className={listing.paginationShell}><Pagination
            currentPage={pageToFetch}
            totalPages={totalPages}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            itemName="administrators"
          /></div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedAdmin)}
        onClose={() => setSelectedAdmin(null)}
        title="Administrator Details"
        maxWidth="600px"
      >
        {selectedAdmin && (
          <div>
            <div
              style={{
                marginBottom: "20px",
                padding: "16px",
                background: "#f8fafc",
                borderRadius: "8px",
              }}
            >
              <h3
                style={{
                  margin: "0 0 8px",
                  color: "#1b2559",
                }}
              >
                {selectedAdmin.fullName ||
                  "Administrator"}
              </h3>

              <AccountStatus
                isActive={selectedAdmin.isActive}
              />
            </div>

            <DetailField label="Administrator ID">
              {getEntityId(selectedAdmin)}
            </DetailField>

            <DetailField label="Full Name">
              {selectedAdmin.fullName || "—"}
            </DetailField>

            <DetailField label="Email Address">
              {selectedAdmin.email || "—"}
            </DetailField>

            <DetailField label="Phone Number">
              {selectedAdmin.phoneNumber || "—"}
            </DetailField>

            <DetailField label="User Reference">
              {selectedAdmin.userReference || "—"}
            </DetailField>

            <DetailField label="Account Type">
              {selectedAdmin.role || "—"}
            </DetailField>

            <DetailField label="Account Status">
              <AccountStatus
                isActive={selectedAdmin.isActive}
              />
            </DetailField>

            <DetailField label="Assigned RBAC Roles">
              {renderRoles(selectedAdmin)}
            </DetailField>

            <DetailField label="Created On">
              {formatDate(selectedAdmin.createdAt)}
            </DetailField>

            <DetailField label="Last Updated">
              {formatDate(selectedAdmin.updatedAt)}
            </DetailField>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "24px",
              }}
            >
              <button
                type="button"
                className={commonStyles.secondaryBtn}
                onClick={() => setSelectedAdmin(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {accessAdmin && (
        <AdminAccessModal
          key={getEntityId(accessAdmin)}
          admin={accessAdmin}
          actorId={actorId}
          onClose={() => setAccessAdmin(null)}
        />
      )}

      {accountModal && (
        <AdminAccountModal
          key={
            `${getEntityId(accountModal.admin)}-${accountModal.mode}`
          }
          admin={accountModal.admin}
          mode={accountModal.mode}
          actorId={actorId}
          onClose={() => setAccountModal(null)}
          onSuccess={async () => {
            setSelectedAdmin(null);

            if (canReadAdmins) {
              await refetch();
            }
          }}
        />
      )}
    </div>
  );
};

export default ManageAdminUsers;
