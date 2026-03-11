import React, { useState, useMemo } from "react";
import {
  SquarePen,
  Trash2,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Filter,
  Download,
  Plus,
  Settings2,
  X,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers, deactivateUser } from "../../services/userServices";
import Table from "../../components/UI/Table/Table";
import styles from "./users.module.css";

// Saare possible columns jo response se aa sakte hain
const MASTER_USER_COLUMNS = {
  fullName: { header: "User Name", key: "fullName", sortable: true },
  email: { header: "Email", key: "email", sortable: true },
  phoneNumber: { header: "Phone", key: "phoneNumber" },
  createdAt: { header: "Created On", key: "createdAt", sortable: true },
  role: { header: "Role", key: "role" },
  isAdmin: { header: "Admin", key: "isAdmin" }, // Admin column added
};

const Users = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [showColManager, setShowColManager] = useState(false);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // Default visible columns
  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "email",
    "phoneNumber",
    "createdAt",
    "isAdmin",
  ]);

  const {
    data: apiResponse,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ["users", page, activeStatus],
    queryFn: () =>
      fetchUsers({ page, limit: 10, role: "USER", isComplete: true }),
    placeholderData: (previousData) => previousData,
  });

  const mutation = useMutation({
    mutationFn: ({ id, currentStatus }) => deactivateUser(id, currentStatus),
    onSuccess: () => queryClient.invalidateQueries(["users"]),
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr?.$date || dateStr);
    return isNaN(d)
      ? "—"
      : d.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
  };

  // Dynamic Column Logic
  const columns = useMemo(() => {
    const cols = [
      {
        header: "Select",
        render: () => <input type="checkbox" className={styles.tableCheck} />,
        width: "40px",
      },
    ];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_USER_COLUMNS[key] };

      if (key === "fullName") {
        config.render = (row) => (
          <div className={styles.userCell}>
            <span
              className={styles.clickableName}
              onClick={() => navigate(`/users/${row._id?.$oid || row._id}`)}
            >
              {row.fullName || "Guest User"}
            </span>
          </div>
        );
      } else if (key === "createdAt") {
        config.render = (row) => formatDate(row.createdAt);
      } else if (key === "isAdmin") {
        config.render = (row) => (
          <span className={row.isAdmin ? styles.adminBadge : styles.userBadge}>
            {row.isAdmin ? "Yes" : "No"}
          </span>
        );
      }
      cols.push(config);
    });

    // Static Status & Actions Columns
    cols.push(
      {
        header: "Status",
        render: (row) => (
          <span
            className={
              row.isActive ? styles.statusActive : styles.statusInactive
            }
          >
            {row.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
      {
        header: "Actions",
        render: (row) => (
          <div className={styles.actionGroup}>
            {/* <button className={styles.editBtn} style={{ cursor: "default" }}>
              <SquarePen size={20} />
            </button> */}
            <button
              className={styles.deleteBtn}
              onClick={() =>
                mutation.mutate({
                  id: row._id?.$oid || row._id,
                  currentStatus: row.isActive,
                })
              }
            >
              {row.isActive ? (
                <Trash2 size={20} color="#ee5d50" />
              ) : (
                <UserCheck size={20} color="#015F9D" />
              )}
            </button>
          </div>
        ),
      },
    );
    return cols;
  }, [visibleKeys, navigate, mutation]);

  const rawData = apiResponse?.data || [];
  const sortedUsers = useMemo(() => {
    return [...rawData].sort((a, b) => {
      let aV =
        sortConfig.key === "createdAt"
          ? a.createdAt?.$date || a.createdAt
          : a[sortConfig.key];
      let bV =
        sortConfig.key === "createdAt"
          ? b.createdAt?.$date || b.createdAt
          : b[sortConfig.key];
      if (!aV) return 1;
      if (!bV) return -1;
      return sortConfig.direction === "asc"
        ? aV > bV
          ? 1
          : -1
        : aV < bV
          ? 1
          : -1;
    });
  }, [rawData, sortConfig]);

  return (
    <div className={styles.pageContainer}>
      {(isLoading || isFetching) && (
        <div className={styles.fullLoader}>
          <Loader2 className={styles.spin} size={40} />
        </div>
      )}

      <div className={styles.header}>
        <h1 className={styles.title}>Users</h1>
        <div className={styles.actions}>
          <button className={styles.secondaryBtn}>
            <Filter size={12} /> Filter
          </button>
          <button className={styles.secondaryBtn}>
            <Download size={12} /> Export
          </button>

          {/* Settings / Column Manager */}
          <div className={styles.columnManagerContainer}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={12} /> Settings
            </button>
            {showColManager && (
              <div className={styles.colDropdown}>
                <div className={styles.dropdownHeader}>
                  <span>Manage Columns</span>
                  <X
                    size={14}
                    className={styles.closeIcon}
                    onClick={() => setShowColManager(false)}
                  />
                </div>
                <div className={styles.optionsList}>
                  {Object.keys(MASTER_USER_COLUMNS).map((key) => (
                    <label key={key} className={styles.colOption}>
                      <input
                        type="checkbox"
                        checked={visibleKeys.includes(key)}
                        onChange={() =>
                          setVisibleKeys((prev) =>
                            prev.includes(key)
                              ? prev.filter((k) => k !== key)
                              : [...prev, key],
                          )
                        }
                      />
                      {MASTER_USER_COLUMNS[key].header}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* <button className={styles.primaryBtn}>
            <Plus size={12} /> Add New User
          </button> */}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.tabs}>
          {["All", "Active", "Inactive"].map((s) => (
            <button
              key={s}
              className={activeStatus === s ? styles.tabActive : styles.tab}
              onClick={() => {
                setActiveStatus(s);
                setPage(1);
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <div className={styles.responsiveTable}>
          <Table
            columns={columns}
            data={sortedUsers}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((prev) => ({
                key,
                direction:
                  prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
        </div>

        <div className={styles.footer}>
          <span className={styles.entryText}>
            Showing <b>{sortedUsers.length}</b> users
          </span>
          <div className={styles.pagination}>
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={24} />
            </button>
            <span className={styles.pageInfo}>
              Page {page} of {apiResponse?.pagination?.pages || 1}
            </span>
            <button
              disabled={page >= (apiResponse?.pagination?.pages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Users;
