import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Pencil,
  X,
  Check,
  ArrowLeft,
  Settings2,
  Loader2,
  Download,
} from "lucide-react";
import { exportDataAPI, extractExportId } from "../../../utils/exportUtils";
import {
  fetchAllRoles,
  updateRole,
} from "../../../services/rbacServices";
import usersStyles from "../../Users/users.module.css";
import Table from "../../../components/UI/Table/Table";
import Modal from "../../../components/UI/Modal/Modal";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import RoleForm from "./RoleForm";
import styles from "./roles.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Role Name", key: "name", sortable: true },
  key: { header: "Role Key", key: "key", sortable: true },
  _id: { header: "ID", key: "_id" },
  permissionsCount: { header: "Permissions", key: "permissionsCount" },
  description: { header: "Description", key: "description" },
};

const ManageRoles = () => {
  const queryClient = useQueryClient();
  const [view, setView] = useState("list");
  const [selectedRole, setSelectedRole] = useState(null);

  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);

  // Search & Filter States
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  // Debounce Search Logic
  

  const [sortConfig, setSortConfig] = useState({
    key: "name",
    direction: "asc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "key",
    "permissionsCount",
    "description",
  ]);

  // Edit Inline States (for Detail View)
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- Fetch Data ---
  const { data: rolesResponse, isLoading, isError } = useQuery({
    queryKey: ["roles", appliedSearch, sortConfig],
    queryFn: () =>
      fetchAllRoles({
        searchTerm: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      }),
  });

  const roles = useMemo(() => {
    return Array.isArray(rolesResponse) ? rolesResponse : (rolesResponse?.data || []);
  }, [rolesResponse]);

  const updateMutation = useMutation({
    mutationFn: (payload) =>
      updateRole({ id: selectedRole._id?.$oid || selectedRole._id, payload }),
    onSuccess: (updatedData) => {
      queryClient.invalidateQueries(["roles"]);
      const newData = updatedData.data || updatedData;
      
      const normalizedData = {
        ...newData,
        id: newData._id?.$oid || newData._id,
      };

      setSelectedRole(normalizedData);
      setEditingField(null);
      toast.success("Role updated successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err?.message || "Update failed");
    }
  });

  const filteredData = useMemo(() => {
    if (!Array.isArray(roles)) return [];
    return roles;
  }, [roles]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage]);

  // Sync selectedRole with fresh data whenever roles change
  useEffect(() => {
    if (selectedRole && Array.isArray(roles)) {
      const selectedId = selectedRole._id?.$oid || selectedRole._id;
      const updatedRole = roles.find(r => (r._id?.$oid || r._id) === selectedId);
      if (updatedRole) {
        setSelectedRole(updatedRole);
      }
    }
  }, [roles]);


  // Handlers
  const handleExport = () => {
    exportDataAPI("/rbac/roles/export", { roleIds: filteredData.map(extractExportId).filter(Boolean) }, "Roles_Report");
  };

  const handleEdit = (item) => {
    setSelectedRole(item);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedRole(null);
    setEditingField(null);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleInlineUpdate = (key) => {
    if (!editValue.trim()) return toast.error("Value cannot be empty");

    const payload = {
      name: key === "name" ? editValue : selectedRole.name,
      key: key === "key" ? editValue : selectedRole.key,
      description: key === "description" ? editValue : selectedRole.description,
      permissions: selectedRole.permissions?.map(p => p._id?.$oid || p._id || p.id || p) || [],
    };
    updateMutation.mutate(payload);
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "_id") {
        config.render = (row) => (
          <span style={{ fontSize: "12px", color: "#707eae" }}>
            {(row._id?.$oid || row._id || "").slice(-5).toUpperCase()}
          </span>
        );
      } else if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.locationNameLink}
            onClick={() => handleEdit(row)}
          >
            {row.name}
          </span>
        );
      } else if (key === "permissionsCount") {
        config.render = (row) => (
          <span style={{ fontWeight: 600 }}>
            {Array.isArray(row.permissions) ? row.permissions.length : 0}
          </span>
        );
      } else if (key === "description") {
        config.render = (row) => (
          <div
            style={{
              maxWidth: "300px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {row.description}
          </div>
        );
      }

      cols.push(config);
    });

    cols.push({
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className={commonStyles.actionBtns}>
          <button
            className={commonStyles.editBtn}
            onClick={() => handleEdit(row)}
            title="Edit"
          >
            <Pencil size={16} />
          </button>
        </div>
      ),
      width: "80px",
    });

    return cols;
  }, [visibleKeys]);

  if (view === "detail" && selectedRole) {
    return (
      <div className={styles.container}>
        <div className={styles.tableHeaderSection}>
          <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
            <button className={commonStyles.backBtn} onClick={handleBackToList}>
              <ArrowLeft size={18} />
            </button>
            <h2 className={styles.tableTitle}>Role Details</h2>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>Details Overview</span>
        </div>

        <div className={styles.detailViewContainer}>
          {[
            { label: "Role Name", key: "name", value: selectedRole.name },
            { label: "Role Key", key: "key", value: selectedRole.key },
            {
              label: "Description",
              key: "description",
              value: selectedRole.description,
            },
          ].map((field) => (
            <div 
              key={field.key} 
              className={styles.detailRow}
              style={field.key === "description" ? { gridColumn: "1 / -1", alignItems: "flex-start" } : {}}
            >
              <div className={styles.inlineRowWrapper} style={field.key === "description" ? { flexDirection: "column", alignItems: "flex-start", width: "100%" } : {}}>
                <label className={styles.fieldLabel} style={field.key === "description" ? { marginBottom: "12px" } : {}}>{field.label}</label>
                <div className={styles.fieldValueWrapper} style={field.key === "description" ? { width: "100%" } : {}}>
                  {editingField === field.key ? (
                    <div className={styles.editInputGroup} style={field.key === "description" ? { alignItems: "flex-start" } : {}}>
                      {field.key === "description" ? (
                        <textarea
                          className={styles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          style={{ minHeight: "100px", resize: "vertical" }}
                          autoFocus
                        />
                      ) : (
                        <input
                          className={styles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(field.key === "key" ? e.target.value.toUpperCase() : e.target.value)}
                          autoFocus
                        />
                      )}
                      <Check
                        size={18}
                        className={styles.saveIcon}
                        onClick={() => handleInlineUpdate(field.key)}
                        style={field.key === "description" ? { marginTop: "10px" } : {}}
                      />
                      <X
                        size={18}
                        className={styles.cancelIcon}
                        onClick={() => setEditingField(null)}
                        style={field.key === "description" ? { marginTop: "10px" } : {}}
                      />
                    </div>
                  ) : (
                    <>
                      <span className={styles.fieldValue} style={field.key === "description" ? { whiteSpace: "pre-wrap", wordBreak: "break-word" } : {}}>
                        {field.value || "N/A"}
                      </span>
                      <Pencil
                        size={18}
                        className={styles.editIcon}
                        onClick={() => {
                          setEditingField(field.key);
                          setEditValue(field.value || "");
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Permissions display */}
          <div className={styles.detailRow} style={{ gridColumn: "1 / -1", alignItems: "flex-start" }}>
            <div className={styles.inlineRowWrapper} style={{ flexDirection: "column", alignItems: "flex-start", width: "100%" }}>
              <label className={styles.fieldLabel} style={{ marginBottom: "12px" }}>Assigned Permissions</label>
              <div className={styles.fieldValueWrapper} style={{ width: "100%" }}>
                 <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                   {selectedRole.permissions && selectedRole.permissions.length > 0 ? (
                     selectedRole.permissions.map((p, idx) => (
                       <span key={idx} style={{ padding: "4px 8px", background: "#f1f5f9", borderRadius: "4px", fontSize: "12px", color: "#334155", border: "1px solid #e2e8f0" }}>
                         {typeof p === 'object' ? p.name : p}
                       </span>
                     ))
                   ) : (
                     <span style={{ color: "#888", fontSize: "14px" }}>No permissions assigned</span>
                   )}
                 </div>
                 <button 
                   onClick={() => setIsModalOpen(true)}
                   style={{ marginTop: "15px", padding: "6px 12px", background: "#1089cb", color: "white", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "13px" }}
                 >
                   Manage Permissions
                 </button>
              </div>
            </div>
          </div>
        </div>

        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={selectedRole ? "Edit Role" : "Add New Role"}
          width="600px"
        >
          <RoleForm
            editData={selectedRole}
            onClose={() => setIsModalOpen(false)}
            onSuccess={() => {
              queryClient.invalidateQueries(["roles"]);
            }}
          />
        </Modal>
      </div>
    );
  }

  return (
    <div className={commonStyles.pageContainer}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Roles</h1>
        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search roles..."
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setAppliedSearch(quickSearch);
                  if (typeof setPage === 'function') setPage(1);
                  if (typeof setCurrentPage === 'function') setCurrentPage(1);
                }
              }}
              className={commonStyles.searchInput}
            />
          </div>

          <button className={commonStyles.secondaryBtn} onClick={handleExport}>
            <Download size={14} /> Export
          </button>

          <div className={commonStyles.relative}>
            <button
              onClick={() => setShowColManager(!showColManager)}
              className={commonStyles.secondaryBtn}
            >
              <Settings2 size={14} /> Settings
            </button>
            {showColManager && (
              <>
                <div
                  onClick={() => setShowColManager(false)}
                  className={commonStyles.invisibleOverlay}
                ></div>
                <div className={commonStyles.colDropdown}>
                  <div className={commonStyles.popupHeader}>
                    <h4>Manage Columns</h4>
                    <X
                      size={16}
                      onClick={() => setShowColManager(false)}
                      className={commonStyles.cursorPointer}
                    />
                  </div>
                  <div className={commonStyles.optionsList}>
                    {Object.keys(MASTER_COLUMN_CONFIGS).map((key) => (
                      <label key={key} className={commonStyles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() => toggleColumn(key)}
                        />
                        <span>{MASTER_COLUMN_CONFIGS[key].header}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => {
              setSelectedRole(null);
              setIsModalOpen(true);
            }}
            className={commonStyles.primaryBtn}
          >
            <Plus size={18} /> Add Role
          </button>
        </div>
      </div>

      <div className={commonStyles.card} style={{ marginTop: "20px" }}>
        <div className={commonStyles.responsiveTable}>
          {isLoading ? (
            <div className={commonStyles.loadingState}>
              <Loader />
            </div>
          ) : isError ? (
            <div className={commonStyles.errorState}>
              Failed to load roles. Please try again.
            </div>
          ) : (
            <Table
              columns={dynamicColumns}
              data={paginatedData}
              sortConfig={sortConfig}
              onSort={(key) => {
                setSortConfig((prev) => ({
                  key,
                  direction:
                    prev.key === key && prev.direction === "asc" ? "desc" : "asc",
                }));
              }}
            />
          )}
        </div>
        {!isLoading && !isError && totalPages >= 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredData.length}
            onPageChange={setCurrentPage}
            itemName="roles"
          />
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={selectedRole ? "Edit Role" : "Add New Role"}
        width="600px"
      >
        <RoleForm
          editData={selectedRole}
          onClose={() => setIsModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries(["roles"]);
          }}
        />
      </Modal>
    </div>
  );
};

export default ManageRoles;
