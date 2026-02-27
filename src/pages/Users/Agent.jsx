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
  ShieldCheck,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers, deactivateUser } from "../../services/userServices";
import Table from "../../components/UI/Table/Table";
import styles from "./users.module.css";

const Agents = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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
    queryKey: ["agents", page],
    queryFn: () =>
      fetchUsers({ page, limit: 10, role: "COORDINATOR", isComplete: true }),
    placeholderData: (previousData) => previousData,
  });

  const mutation = useMutation({
    mutationFn: ({ id, currentStatus }) => deactivateUser(id, currentStatus),
    onSuccess: () => queryClient.invalidateQueries(["agents"]),
  });

  const formatDate = (dateStr) => {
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

  // Click handler logic for dynamic routing
  const handleUserClick = (row) => {
    const id = row._id?.$oid || row._id;
    // Agar role COORDINATOR hai toh coordinators route, warna agents route
    if (row.role === "COORDINATOR") {
      navigate(`/coordinators/${id}`);
    } else {
      navigate(`/agents/${id}`);
    }
  };

  const columns = [
    {
      header: "Select",
      render: () => <input type="checkbox" className={styles.tableCheck} />,
    },
    {
      header: "Agent Name",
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
            style={{
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              objectFit: "cover",
            }}
          /> */}
          <span
            className={styles.clickableName}
            onClick={() => handleUserClick(row)}
          >
            {row.fullName}
          </span>
        </div>
      ),
    },
    { header: "Phone", key: "phoneNumber" },
    {
      header: "KYC Status",
      render: (row) => (
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          {/* <ShieldCheck
            size={16}
            color={row.isDocumentVerified ? "#05cd99" : "#ee5d50"}
          /> */}
          <span style={{ fontSize: "12px", fontWeight: "400" }}>
            {row.documentVerification?.status || "PENDING"}
          </span>
        </div>
      ),
    },
    {
      header: "Joined On",
      key: "createdAt",
      sortable: true,
      render: (row) => formatDate(row.createdAt),
    },
    {
      header: "Actions",
      render: (row) => (
        <div className={styles.actionGroup}>
          <button
            className={styles.editBtn}
            onClick={() => handleUserClick(row)}
          >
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
              <UserCheck size={20} color="#05cd99" />
            )}
          </button>
        </div>
      ),
    },
  ];

  const rawData = apiResponse?.data || [];
  const sortedAgents = [...rawData].sort((a, b) => {
    let aV =
      sortConfig.key === "createdAt"
        ? a.createdAt?.$date || a.createdAt
        : a[sortConfig.key];
    let bV =
      sortConfig.key === "createdAt"
        ? b.createdAt?.$date || b.createdAt
        : b[sortConfig.key];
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
        <h1 className={styles.title}>Coordinators</h1>
        <div className={styles.actions}>
          <button className={styles.secondaryBtn}>
            <Filter size={18} /> Filter
          </button>
          <button className={styles.secondaryBtn}>
            <Download size={18} /> Export
          </button>
          <button
            className={styles.primaryBtn}
            onClick={() => navigate("/agents/create")}
          >
            <Plus size={18} /> Add New Agent
          </button>
        </div>
      </div>

      <div className={styles.card}>
        <Table
          columns={columns}
          data={sortedAgents}
          sortConfig={sortConfig}
          onSort={handleSort}
        />

        <div className={styles.footer}>
          <span className={styles.entryText}>
            Showing <b>{sortedAgents.length}</b> agents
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

export default Agents;
