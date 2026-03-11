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

// Saare fields jo response se aa sakte hain
const MASTER_AGENT_COLUMNS = {
  fullName: { header: "Agent Name", key: "fullName", sortable: true },
  phoneNumber: { header: "Phone", key: "phoneNumber" },
  kycStatus: { header: "KYC Status", key: "kycStatus" },
  createdAt: { header: "Joined On", key: "createdAt", sortable: true },
  role: { header: "Role", key: "role" },
  isAdmin: { header: "Admin", key: "isAdmin" },
};

const Agents = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [showColManager, setShowColManager] = useState(false);
  const [sortConfig, setSortConfig] = useState({
    key: "createdAt",
    direction: "desc",
  });

  // Default selection for Agents table
  const [visibleKeys, setVisibleKeys] = useState([
    "fullName",
    "phoneNumber",
    "kycStatus",
    "createdAt",
  ]);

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

  const handleUserClick = (row) => {
    const id = row._id?.$oid || row._id;
    if (row.role === "COORDINATOR") {
      navigate(`/coordinators/${id}`);
    } else {
      navigate(`/agents/${id}`);
    }
  };

  // Dynamic Columns Logic
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const columns = useMemo(() => {
    const cols = [
      {
        header: "Select",
        render: () => <input type="checkbox" />,
        width: "40px",
      },
    ];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_AGENT_COLUMNS[key] };

      if (key === "fullName") {
        config.render = (row) => (
          <span
            className={styles.clickableName}
            onClick={() => handleUserClick(row)}
          >
            {row.fullName}
          </span>
        );
      } else if (key === "kycStatus") {
        config.render = (row) => (
          <span>{row.documentVerification?.status || "PENDING"}</span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => formatDate(row.createdAt);
      } else if (key === "isAdmin") {
        config.render = (row) => <span>{row.isAdmin ? "Yes" : "No"}</span>;
      }
      cols.push(config);
    });

    cols.push({
      header: "Actions",
      render: (row) => (
        <div className={styles.actionGroup}>
          {/* <button
            className={styles.editBtn}
            onClick={() => handleUserClick(row)}
          >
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
    });
    return cols;
  }, [visibleKeys, navigate, mutation]);

  const rawData = apiResponse?.data || [];
  const sortedAgents = useMemo(() => {
    return [...rawData].sort((a, b) => {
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
  }, [rawData, sortConfig]);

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
            <Filter size={12} /> Filter
          </button>
          <button className={styles.secondaryBtn}>
            <Download size={12} /> Export
          </button>

          {/* Settings / Column Management */}
          <div style={{ position: "relative" }}>
            <button
              className={styles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={12} /> Settings
            </button>
            {showColManager && (
              <div
                style={{
                  position: "absolute",
                  top: "45px",
                  right: 0,
                  background: "#fff",
                  border: "1px solid #e0e5f2",
                  borderRadius: "12px",
                  padding: "15px",
                  zIndex: 100,
                  boxShadow: "0 10px 20px rgba(0,0,0,0.05)",
                  width: "180px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginBottom: "10px",
                    fontSize: "12px",
                    fontWeight: "600",
                  }}
                >
                  <span>Manage Columns</span>
                  <X
                    size={14}
                    style={{ cursor: "pointer" }}
                    onClick={() => setShowColManager(false)}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  {Object.keys(MASTER_AGENT_COLUMNS).map((key) => (
                    <label
                      key={key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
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
                      {MASTER_AGENT_COLUMNS[key].header}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* <button
            className={styles.primaryBtn}
            onClick={() => navigate("/agents/create")}
          >
            <Plus size={12} /> Add New Agent
          </button> */}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.responsiveTable}>
          <Table
            columns={columns}
            data={sortedAgents}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig((p) => ({
                key,
                direction:
                  p.key === key && p.direction === "asc" ? "desc" : "asc",
              }))
            }
          />
        </div>

        <div className={styles.footer}>
          <span className={styles.entryText}>
            Showing <b>{sortedAgents.length}</b> agents
          </span>
          <div className={styles.pagination}>
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className={styles.deleteBtn}
            >
              <ChevronLeft size={24} />
            </button>
            <span className={styles.pageInfo}>
              Page {page} of {apiResponse?.pagination?.pages || 1}
            </span>
            <button
              disabled={page >= (apiResponse?.pagination?.pages || 1)}
              onClick={() => setPage((p) => p + 1)}
              className={styles.deleteBtn}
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
