import React, { useState } from "react";
import {
  ListFilter,
  Download,
  Plus,
  Eye,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUsers } from "../../services/userServices";
import Table from "../../components/UI/Table/Table";
import styles from "./users.module.css";

const Users = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("All");
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data: apiResponse, isLoading } = useQuery({
    queryKey: ["users", page, activeTab],
    queryFn: () =>
      fetchUsers({
        page: page,
        limit: limit,
        role: "USER",
        isComplete: true,
        isActive: activeTab === "All" ? undefined : activeTab === "Active",
      }),
  });

  const allUsers = apiResponse?.data || [];

  const totalItems =
    apiResponse?.pagination?.total || (allUsers.length > 0 ? 11 : 0);
  const totalPages =
    apiResponse?.pagination?.pages || Math.ceil(totalItems / limit);
  const currentPage = apiResponse?.pagination?.page || page;

  const columns = [
    {
      header: "User",
      render: (row) => (
        <div className={styles.userInfo}>
          <img
            src={
              row.profileImage ||
              `https://ui-avatars.com/api/?name=${row.fullName || row.phoneNumber}&background=random`
            }
            className={styles.avatar}
            alt="profile"
          />
          <div className={styles.nameDetails}>
            <span className={styles.userName}>
              {row.fullName || "Guest User"}
            </span>
          </div>
        </div>
      ),
    },
    { header: "Phone", key: "phoneNumber" },
    { header: "Referral", key: "referralCode" },
    {
      header: "Joined On",
      render: (row) => {
        const dateObj = row.createdAt?.$date || row.createdAt;
        return dateObj ? new Date(dateObj).toLocaleDateString("en-GB") : "N/A";
      },
    },
    {
      header: "Status",
      render: (row) => (
        <span
          className={row.isActive ? styles.badgeActive : styles.badgeInactive}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      header: "Actions",
      render: (row) => (
        <div className={styles.actions}>
          <button
            className={styles.actionBtn}
            onClick={() => navigate(`/users/${row._id?.$oid || row._id}`)}
          >
            <Eye size={18} />
          </button>
          <button className={styles.actionBtn}>
            {row.isActive ? (
              <UserX size={18} className={styles.redIcon} />
            ) : (
              <UserCheck size={18} className={styles.greenIcon} />
            )}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.topHeader}>
        <h1 className={styles.mainTitle}>User Management</h1>
        <div className={styles.headerBtns}>
          <button className={styles.btnSecondary}>
            <ListFilter size={18} /> Filter
          </button>
          <button className={styles.btnSecondary}>
            <Download size={18} /> Export
          </button>
        </div>
      </div>

      <div className={styles.tabsContainer}>
        {["All", "Active", "Inactive"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? styles.tabActive : styles.tabLink}
            onClick={() => {
              setActiveTab(tab);
              setPage(1);
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className={styles.tableWrapper}>
        {isLoading ? (
          <div className={styles.loadingState}>Fetching Users...</div>
        ) : (
          <>
            <Table columns={columns} data={allUsers} />

            <div className={styles.paginationSection}>
              <div className={styles.pageCount}>
                Showing <b>{allUsers.length}</b> of <b>{totalItems}</b> users
              </div>
              <div className={styles.paginationControls}>
                <button
                  className={styles.pCircleBtn}
                  disabled={currentPage <= 1}
                  onClick={() => setPage((prev) => prev - 1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <span className={styles.pageIndicator}>
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  className={styles.pCircleBtn}
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((prev) => prev + 1)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Users;
