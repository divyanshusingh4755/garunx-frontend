import React, { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Filter, X, Settings2, Loader2, Download, Check } from "lucide-react";
import { fetchUsers } from "../../../services/userServices";
import { fetchAllRoles, assignRolesToUser } from "../../../services/rbacServices";
import { exportToCSV } from "../../../utils/exportUtils";
import Table from "../../../components/UI/Table/Table";
import Loader from "../../../components/UI/Loader/Loader";
import Pagination from "../../../components/UI/Pagination/Pagination";
import commonStyles from "../../../styles/manageLayout.module.css";
import { toast } from "react-hot-toast";

const MASTER_COLUMN_CONFIGS = {
  fullName: { header: "Name", key: "fullName", sortable: true },
  phoneNumber: { header: "Phone", key: "phoneNumber" },
  email: { header: "Email", key: "email" },
  roles: { header: "Role", key: "roles" },
};

const ManageAdminUsers = () => {
  const queryClient = useQueryClient();
  const [showColManager, setShowColManager] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [editingUserId, setEditingUserId] = useState(null);
  const [editRoleValue, setEditRoleValue] = useState("");

  const [sortConfig, setSortConfig] = useState({
    key: "fullName",
    direction: "asc",
  });

  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "phoneNumber",
    "email",
    "roles",
  ]);

  // Debounce Search
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (appliedSearch !== quickSearch) {
        setAppliedSearch(quickSearch);
      }
    }, 800);
    return () => clearTimeout(delayDebounceFn);
  }, [quickSearch]);

  const { data: usersResponse, isLoading, isError } = useQuery({
    queryKey: ["admin_users", appliedSearch, sortConfig],
    queryFn: () =>
      fetchUsers({
        searchTerm: appliedSearch || undefined,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      }),
  });

  const { data: rolesResponse } = useQuery({
    queryKey: ["roles"],
    queryFn: () => fetchAllRoles(),
  });

  const allRoles = Array.isArray(rolesResponse) ? rolesResponse : (rolesResponse?.data || rolesResponse?.roles || []);
  const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse?.data || usersResponse?.users || []);

  // Filter out users to only show ones that have a role (or specifically 'admin' if requested)
  // For now, based on "isme sirf admin role bale user hi dikhana", we filter users who have any RBAC role assigned.
  const filteredData = useMemo(() => {
    if (!Array.isArray(allUsers)) return [];
    return allUsers.filter(user => {
      // Direct string role check
      if (typeof user.role === 'string' && user.role.toLowerCase().includes('admin')) return true;
      
      // Array of roles check
      if (user.roles && user.roles.length > 0) {
        return user.roles.some(roleItem => {
          if (typeof roleItem === 'object' && roleItem.name) {
            return roleItem.name.toLowerCase().includes('admin');
          }
          const roleId = typeof roleItem === 'object' ? (roleItem._id?.$oid || roleItem._id) : roleItem;
          const matchedRole = allRoles.find(r => (r._id?.$oid || r._id) === roleId);
          return matchedRole && matchedRole.name.toLowerCase().includes('admin');
        });
      }
      return false;
    });
  }, [allUsers, allRoles]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredData, currentPage]);

  const handleExport = () => {
    exportToCSV(filteredData, "Admin_Users_Report", visibleKeys);
  };

  const [localRoleOverrides, setLocalRoleOverrides] = useState({});

  const handleRoleUpdate = async (userId) => {
    if (!editRoleValue) return toast.error("Please select a role");
    try {
      await assignRolesToUser({ userId, roles: [editRoleValue] });
      // Optimistic update — immediately show new role in UI
      const newRole = allRoles.find(r => (r._id?.$oid || r._id) === editRoleValue);
      if (newRole) {
        setLocalRoleOverrides(prev => ({ ...prev, [userId]: newRole.name }));
      }
      queryClient.invalidateQueries(["admin_users"]);
      setEditingUserId(null);
      toast.success("Role assigned successfully");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to assign role");
    }
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "roles") {
        config.render = (row) => {
          const userId = row._id?.$oid || row._id || row.id;
          
          if (editingUserId === userId) {
            return (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <select 
                  value={editRoleValue} 
                  onChange={(e) => setEditRoleValue(e.target.value)}
                  style={{ padding: "4px", borderRadius: "4px", border: "1px solid #e0e5f2", fontSize: "12px", width: "130px" }}
                >
                  <option value="">Select Role</option>
                  {allRoles.map(r => (
                    <option key={r._id?.$oid || r._id} value={r._id?.$oid || r._id}>{r.name}</option>
                  ))}
                </select>
                <Check size={14} color="#10b981" cursor="pointer" onClick={() => handleRoleUpdate(userId)} />
                <X size={14} color="#ef4444" cursor="pointer" onClick={() => setEditingUserId(null)} />
              </div>
            );
          }

          // Determine display role from various possible formats
          let displayRole = "None";

          // Check optimistic override first (set after successful assign)
          if (localRoleOverrides[userId]) {
            displayRole = localRoleOverrides[userId];
          } else if (row.roles && row.roles.length > 0) {
            const firstRole = row.roles[0];
            if (typeof firstRole === 'object' && firstRole !== null) {
              displayRole = firstRole.name || firstRole.roleName || "Unknown";
            } else if (typeof firstRole === 'string') {
              const matched = allRoles.find(r =>
                (r._id?.$oid || r._id) === firstRole || r._id === firstRole
              );
              displayRole = matched ? matched.name : firstRole;
            }
          } else if (row.role && typeof row.role === 'string') {
            displayRole = row.role;
          }

          const currentRoleId = row.roles && row.roles.length > 0 
            ? (typeof row.roles[0] === 'object' ? (row.roles[0]._id?.$oid || row.roles[0]._id) : row.roles[0]) 
            : null;

          return (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "13px", color: "#2b3674", fontWeight: 500 }}>{displayRole}</span>
              <span 
                style={{ cursor: "pointer", color: "#1089cb", fontSize: "12px", textDecoration: "underline" }}
                onClick={() => {
                  setEditingUserId(userId);
                  setEditRoleValue(currentRoleId || "");
                }}
              >
                Change
              </span>
            </div>
          );
        };
      }
      cols.push(config);
    });

    return cols;
  }, [visibleKeys, editingUserId, editRoleValue, allRoles]);

  return (
    <div className={commonStyles.pageContainer}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Admin Users</h1>
        <div className={commonStyles.actions}>
          <div className={commonStyles.searchContainer}>
            <input
              type="text"
              placeholder="Search users..."
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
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
              Failed to load admin users. Please try again.
            </div>
          ) : (
            <Table
              columns={dynamicColumns}
              data={paginatedData}
              sortConfig={sortConfig}
              onSort={(key) => {
                setSortConfig((prev) => ({
                  key,
                  direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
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
            itemName="users"
          />
        )}
      </div>
    </div>
  );
};

export default ManageAdminUsers;
