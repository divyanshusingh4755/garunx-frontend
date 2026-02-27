import React, { useState } from "react";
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
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers, deactivateUser } from "../../services/userServices";
import Table from "../../components/UI/Table/Table";
import styles from "./users.module.css";

const Users = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeStatus, setActiveStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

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

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const columns = [
    {
      header: "Select",
      render: () => <input type="checkbox" className={styles.tableCheck} />,
    },
    {
      header: "User Name",
      key: "fullName",
      sortable: true,
      render: (row) => (
        <div className={styles.userCell}>
          {/* <img
            src={
              row.profileImage ||
              `https://ui-avatars.com/api/?name=${row.fullName}`
            }
            alt="profile"
          /> */}
          <span
            className={styles.clickableName}
            onClick={() => navigate(`/users/${row._id?.$oid || row._id}`)}
          >
            {row.fullName || "Guest User"}
          </span>
        </div>
      ),
    },
    { header: "Email", key: "email", sortable: true },
    { header: "Phone", key: "phoneNumber" },
    {
      header: "Created On",
      key: "createdAt",
      sortable: true,
      render: (row) => formatDate(row.createdAt),
    },
    {
      header: "Status",
      render: (row) => (
        <span
          className={row.isActive ? styles.statusActive : styles.statusInactive}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      header: "Actions",
      render: (row) => (
        <div className={styles.actionGroup}>
          <button className={styles.editBtn} style={{ cursor: "default" }}>
            <SquarePen size={20} />
          </button>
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
  ];

  // Logic to prevent "No Data" crash
  const rawData = apiResponse?.data || [];
  const sortedUsers = [...rawData].sort((a, b) => {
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
          <button className={styles.primaryBtn}>
            <Plus size={12} /> Add New User
          </button>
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

        <Table
          columns={columns}
          data={sortedUsers}
          sortConfig={sortConfig}
          onSort={handleSort}
        />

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
