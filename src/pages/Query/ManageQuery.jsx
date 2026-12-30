import { usePermission } from "../../hooks/usePermission";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Filter,
  Download,
  X,
  ArrowLeft,
  Settings2,
  User,
  AlertCircle,
  Send,
  ChevronDown,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchAllQueries,
  fetchQueryDetails,
  replyToQuery,
  updateQueryStatus,
  updateQueryPriority,
  updateQueryCategory,
  assignQuery,
} from "../../services/queryServices";
import usersStyles from "../Users/users.module.css";
import Cookies from "js-cookie";
import Table from "../../components/UI/Table/Table";
import Loader from "../../components/UI/Loader/Loader";
import ErrorBoundary from "../../components/UI/ErrorBoundary/ErrorBoundary";
import Pagination from "../../components/UI/Pagination/Pagination";
import styles from "./manageQuery.module.css";
import commonStyles from "../../styles/manageLayout.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  user: { header: "Requester", key: "user", sortable: true },
  subject: { header: "Subject", key: "subject" },
  category: { header: "Category", key: "category", sortable: true },
  priority: { header: "Priority", key: "priority", sortable: true },
  status: { header: "Status", key: "status" },
  date: { header: "Date", key: "date", sortable: true },
};

const QueryDetailView = ({ queryId, onBack }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [replyText, setReplyText] = useState("");
  const [activeModal, setActiveModal] = useState(null); // 'STATUS', 'PRIORITY', 'CATEGORY'
  const [modalValue, setModalValue] = useState("");
  const [modalReason, setModalReason] = useState("");

  const {
    data: detailData,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["queryDetails", queryId],
    queryFn: () => fetchQueryDetails(queryId),
    enabled: Boolean(queryId) && canAccess("user_query.read"),
  });

  const replyMutation = useMutation({
    mutationFn: (payload) => replyToQuery(queryId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["queryDetails", queryId],
      });
      setReplyText("");
      toast.success("Reply sent successfully");
    },
    onError: (err) => {
      console.error("Reply Error:", err);
      toast.error(err?.response?.data?.message || err.message || "Failed to send reply");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ status, reason }) => updateQueryStatus(queryId, status, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["queryDetails", queryId],
      });
      queryClient.invalidateQueries({
        queryKey: ["queries"],
      });
      setActiveModal(null);
      toast.success("Status updated successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update status");
    },
  });

  const priorityMutation = useMutation({
    mutationFn: ({ priority, reason }) => updateQueryPriority(queryId, priority, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["queryDetails", queryId],
      });
      queryClient.invalidateQueries({
        queryKey: ["queries"],
      });
      setActiveModal(null);
      toast.success("Priority updated successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update priority");
    },
  });

  const categoryMutation = useMutation({
    mutationFn: ({ category, reason }) => updateQueryCategory(queryId, category, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["queryDetails", queryId],
      });
      queryClient.invalidateQueries({
        queryKey: ["queries"],
      });
      setActiveModal(null);
      toast.success("Category updated successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to update category");
    },
  });

  const assignMutation = useMutation({
    mutationFn: (adminId) => assignQuery(queryId, adminId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["queryDetails", queryId],
      });
      queryClient.invalidateQueries({
        queryKey: ["queries"],
      });
      toast.success("Query assigned to you successfully");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || "Failed to assign query");
    },
  });

  const handleAssignToMe = () => {
    if (!canAccess("user_query.assign")) return;
    const token = Cookies.get("token");
    if (!token) {
      toast.error("Not authenticated");
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const adminId = payload.id || payload._id || payload.userId;
      if (adminId) {
        assignMutation.mutate(adminId);
      } else {
        toast.error("Could not find admin ID from session");
      }
    } catch {
      toast.error("Failed to decode token");
    }
  };

  if (isLoading) return <Loader fullPage={false} text="Loading Query Details..." />;
  if (isError)
    return <div style={{ padding: "20px", color: "red" }}>Failed to load query details.</div>;

  const queryInfo = detailData?.data?.query || detailData?.query || {};
  const messages = detailData?.data?.messages || detailData?.messages || [];

  const currentStatus = queryInfo.status || "";
  const currentPriority = queryInfo.priority || "";
  const currentCategory = queryInfo.category || "";

  const renderActionModal = () => {
    if (!activeModal || !canAccess(`user_query.${activeModal.toLowerCase()}`)) return null;

    const isStatus = activeModal === "STATUS";
    const isPriority = activeModal === "PRIORITY";
    const isCategory = activeModal === "CATEGORY";

    const title = isStatus ? "Update Status" : isPriority ? "Update Priority" : "Update Category";
    const isLoading = isStatus
      ? statusMutation.isPending
      : isPriority
        ? priorityMutation.isPending
        : categoryMutation.isPending;

    const handleSubmit = () => {
      if (!modalValue) return toast.error("Please select a value");
      if (!modalReason.trim()) return toast.error("Please provide a reason");

      if (isStatus)
        canAccess("user_query.status") &&
          statusMutation.mutate({ status: modalValue, reason: modalReason });
      else if (isPriority)
        canAccess("user_query.priority") &&
          priorityMutation.mutate({ priority: modalValue, reason: modalReason });
      else if (isCategory)
        canAccess("user_query.category") &&
          categoryMutation.mutate({ category: modalValue, reason: modalReason });
    };

    return (
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.5)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            background: "#fff",
            padding: "24px",
            borderRadius: "12px",
            width: "400px",
            maxWidth: "90%",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "20px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "18px", color: "#1e293b", fontWeight: 600 }}>
              {title}
            </h3>
            <X size={20} cursor="pointer" color="#64748b" onClick={() => setActiveModal(null)} />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "#475569",
                  marginBottom: "6px",
                }}
              >
                Select Value
              </label>
              <select
                value={modalValue}
                onChange={(e) => setModalValue(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  outline: "none",
                  fontSize: "14px",
                }}
              >
                <option value="">-- Select --</option>
                {isStatus && (
                  <>
                    <option value="ONGOING">ONGOING</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </>
                )}
                {isPriority && (
                  <>
                    <option value="HIGH">HIGH</option>
                  </>
                )}
                {isCategory && (
                  <>
                    <option value="SERVICE">SERVICE</option>
                    <option value="BOOKING">BOOKING</option>
                    <option value="PAYMENT">PAYMENT</option>
                    <option value="TECHNICAL">TECHNICAL</option>
                    <option value="GENERAL">GENERAL</option>
                    <option value="OTHER">OTHER</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "#475569",
                  marginBottom: "6px",
                }}
              >
                Reason / Notes
              </label>
              <textarea
                value={modalReason}
                onChange={(e) => setModalReason(e.target.value)}
                rows={3}
                placeholder="Enter reason for this change..."
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  outline: "none",
                  fontSize: "14px",
                  resize: "none",
                }}
              />
            </div>

            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "8px" }}
            >
              <button
                onClick={() => setActiveModal(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#fff",
                  color: "#475569",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={isLoading}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#0F88CA",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: "14px",
                  cursor: "pointer",
                  opacity: isLoading ? 0.7 : 1,
                }}
              >
                {isLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {renderActionModal()}
      <div className={styles.tableHeaderSection}>
        <div style={{ display: "flex", gap: "15px", alignItems: "center", marginBottom: "20px" }}>
          <button className={commonStyles.backBtn} onClick={onBack}>
            <ArrowLeft size={18} />
          </button>
          <h2 className={styles.tableTitle}>Query Details - {queryInfo.queryReference || "N/A"}</h2>
        </div>
      </div>

      <div
        className={styles.tabNav}
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
      >
        <span className={styles.activeTab}>Overview &amp; Messages</span>
        <div style={{ display: "flex", gap: "16px", alignItems: "center", paddingRight: "8px" }}>
          {/* Helper for badge colors */}
          {(() => {
            const getStatusStyle = (val) => {
              switch (val) {
                case "ONGOING":
                  return { bg: "#fef3c7", text: "#92400e", border: "#fde68a" };
                case "RESOLVED":
                  return { bg: "#dcfce7", text: "#166534", border: "#bbf7d0" };
                case "CLOSED":
                  return { bg: "#f1f5f9", text: "#475569", border: "#e2e8f0" };
                default:
                  return { bg: "#e0f2fe", text: "#075985", border: "#bae6fd" };
              }
            };
            const getPriorityStyle = (val) => {
              if (val === "HIGH" || val === "CRITICAL")
                return { bg: "#fee2e2", text: "#991b1b", border: "#fecaca" };
              if (val === "MEDIUM") return { bg: "#ffedd5", text: "#9a3412", border: "#fed7aa" };
              return { bg: "#f1f5f9", text: "#475569", border: "#e2e8f0" };
            };
            const getCategoryStyle = () => ({ bg: "#f3e8ff", text: "#6b21a8", border: "#e9d5ff" });

            const sStyle = getStatusStyle(currentStatus);
            const pStyle = getPriorityStyle(currentPriority);
            const cStyle = getCategoryStyle();

            return (
              <>
                <button
                  disabled={!canAccess("user_query.status")}
                  onClick={() => {
                    if (!canAccess("user_query.status")) return;
                    setActiveModal("STATUS");
                    setModalValue(currentStatus);
                    setModalReason("");
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "6px 12px",
                    borderRadius: "20px",
                    border: `1px solid ${sStyle.border}`,
                    background: sStyle.bg,
                    cursor: "pointer",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  }}
                >
                  <span style={{ fontSize: "12px", color: sStyle.text, opacity: 0.8 }}>
                    Status:
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: sStyle.text }}>
                    {currentStatus || "OPEN"}
                  </span>
                  <ChevronDown size={14} color={sStyle.text} />
                </button>

                <button
                  disabled={!canAccess("user_query.priority")}
                  onClick={() => {
                    if (!canAccess("user_query.priority")) return;
                    setActiveModal("PRIORITY");
                    setModalValue(currentPriority);
                    setModalReason("");
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "6px 12px",
                    borderRadius: "20px",
                    border: `1px solid ${pStyle.border}`,
                    background: pStyle.bg,
                    cursor: "pointer",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  }}
                >
                  <span style={{ fontSize: "12px", color: pStyle.text, opacity: 0.8 }}>
                    Priority:
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: pStyle.text }}>
                    {currentPriority || "NORMAL"}
                  </span>
                  <ChevronDown size={14} color={pStyle.text} />
                </button>

                <button
                  disabled={!canAccess("user_query.category")}
                  onClick={() => {
                    if (!canAccess("user_query.category")) return;
                    setActiveModal("CATEGORY");
                    setModalValue(currentCategory);
                    setModalReason("");
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "6px 12px",
                    borderRadius: "20px",
                    border: `1px solid ${cStyle.border}`,
                    background: cStyle.bg,
                    cursor: "pointer",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  }}
                >
                  <span style={{ fontSize: "12px", color: cStyle.text, opacity: 0.8 }}>
                    Category:
                  </span>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: cStyle.text }}>
                    {currentCategory || "N/A"}
                  </span>
                  <ChevronDown size={14} color={cStyle.text} />
                </button>
              </>
            );
          })()}
        </div>
      </div>

      <div style={{ padding: "24px", display: "flex", gap: "24px", flexWrap: "wrap" }}>
        {/* Left: Query Info */}
        <div
          style={{
            flex: "1 1 300px",
            background: "#fff",
            borderRadius: "12px",
            padding: "20px",
            border: "1px solid #e2e8f0",
            height: "fit-content",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: 600, color: "#334155", marginBottom: "16px" }}>
            Query Information
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <p style={{ fontSize: "12px", color: "#64748b" }}>Requester</p>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                {queryInfo.requesterId?.profileImage ? (
                  <img
                    src={queryInfo.requesterId.profileImage}
                    alt=""
                    style={{ width: "24px", height: "24px", borderRadius: "50%" }}
                  />
                ) : (
                  <div
                    style={{
                      width: "24px",
                      height: "24px",
                      borderRadius: "50%",
                      background: "#e2e8f0",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <User size={12} />
                  </div>
                )}
                <span style={{ fontSize: "14px", fontWeight: 500, color: "#334155" }}>
                  {queryInfo.requesterId?.fullName || "Anonymous"}
                </span>
              </div>
            </div>
            <div>
              <p style={{ fontSize: "12px", color: "#64748b" }}>Subject</p>
              <p style={{ fontSize: "14px", color: "#334155" }}>{queryInfo.subject || "N/A"}</p>
            </div>

            {/* Assignment Section */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "#f8fafc",
                padding: "12px",
                borderRadius: "8px",
                border: "1px dashed #cbd5e1",
              }}
            >
              <div>
                <p style={{ fontSize: "12px", color: "#64748b", marginBottom: "4px" }}>
                  Assigned To
                </p>
                {queryInfo.assignedAdminId ? (
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    {queryInfo.assignedAdminId.profileImage ? (
                      <img
                        src={queryInfo.assignedAdminId.profileImage}
                        alt=""
                        style={{ width: "20px", height: "20px", borderRadius: "50%" }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "20px",
                          height: "20px",
                          borderRadius: "50%",
                          background: "#0F88CA",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <User size={10} color="#fff" />
                      </div>
                    )}
                    <span style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                      {queryInfo.assignedAdminId.fullName || "Admin"}
                    </span>
                  </div>
                ) : (
                  <span style={{ fontSize: "13px", color: "#94a3b8", fontStyle: "italic" }}>
                    Unassigned
                  </span>
                )}
              </div>
              <button
                onClick={handleAssignToMe}
                disabled={!canAccess("user_query.assign") || assignMutation.isPending}
                style={{
                  padding: "6px 12px",
                  borderRadius: "6px",
                  border: "1px solid #0F88CA",
                  background: "#e0f2fe",
                  color: "#0F88CA",
                  fontWeight: 600,
                  fontSize: "12px",
                  cursor: "pointer",
                  opacity: assignMutation.isPending ? 0.7 : 1,
                }}
              >
                {assignMutation.isPending ? "Assigning..." : "Assign to me"}
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <p style={{ fontSize: "12px", color: "#64748b" }}>Category</p>
                <p style={{ fontSize: "14px", color: "#334155" }}>{queryInfo.category || "N/A"}</p>
              </div>
              <div>
                <p style={{ fontSize: "12px", color: "#64748b" }}>Priority</p>
                <p style={{ fontSize: "14px", color: "#334155" }}>
                  {queryInfo.priority || "NORMAL"}
                </p>
              </div>
              <div>
                <p style={{ fontSize: "12px", color: "#64748b" }}>Status</p>
                <p style={{ fontSize: "14px", color: "#334155" }}>
                  {queryInfo.status || "PENDING"}
                </p>
              </div>
              <div>
                <p style={{ fontSize: "12px", color: "#64748b" }}>Date Created</p>
                <p style={{ fontSize: "14px", color: "#334155" }}>
                  {queryInfo.createdAt ? new Date(queryInfo.createdAt).toLocaleDateString() : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Messages Thread */}
        <div
          style={{
            flex: "2 1 400px",
            background: "#f8fafc",
            borderRadius: "12px",
            padding: "20px",
            border: "1px solid #e2e8f0",
          }}
        >
          <h3 style={{ fontSize: "16px", fontWeight: 600, color: "#334155", marginBottom: "16px" }}>
            Conversation Thread
          </h3>
          {messages.length === 0 ? (
            <p style={{ fontSize: "14px", color: "#64748b", textAlign: "center", padding: "20px" }}>
              No messages available.
            </p>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                maxHeight: "500px",
                overflowY: "auto",
                paddingRight: "8px",
              }}
            >
              {messages.map((msg) => {
                const isUser = msg.senderType === "USER";
                return (
                  <div
                    key={msg._id}
                    style={{
                      display: "flex",
                      gap: "12px",
                      flexDirection: isUser ? "row" : "row-reverse",
                      alignSelf: isUser ? "flex-start" : "flex-end",
                      maxWidth: "85%",
                    }}
                  >
                    {msg.senderId?.profileImage ? (
                      <img
                        src={msg.senderId.profileImage}
                        alt=""
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          background: "#cbd5e1",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <User size={16} color="#fff" />
                      </div>
                    )}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: isUser ? "flex-start" : "flex-end",
                        maxWidth: "75%",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          marginBottom: "4px",
                        }}
                      >
                        <span style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                          {msg.senderId?.fullName || "System"}
                        </span>
                        <span style={{ fontSize: "10px", color: "#94a3b8" }}>
                          {new Date(msg.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div
                        style={{
                          background: isUser ? "#fff" : "#e0f2fe",
                          padding: "12px 16px",
                          borderRadius: "12px",
                          border: "1px solid",
                          borderColor: isUser ? "#e2e8f0" : "#bae6fd",
                          color: "#334155",
                          fontSize: "14px",
                          boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                        }}
                      >
                        {msg.message}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Reply Box */}
          <div
            style={{
              marginTop: "20px",
              borderTop: "1px solid #e2e8f0",
              paddingTop: "16px",
              display: "flex",
              gap: "12px",
              alignItems: "flex-start",
            }}
          >
            <textarea
              style={{
                flex: 1,
                padding: "12px",
                border: "1px solid #cbd5e1",
                borderRadius: "8px",
                fontSize: "14px",
                resize: "none",
                minHeight: "60px",
                outline: "none",
                fontFamily: "inherit",
              }}
              placeholder="Type your reply here..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (replyText.trim() && !replyMutation.isPending) {
                    canAccess("user_query.reply") && replyMutation.mutate({ message: replyText });
                  }
                }
              }}
            />
            <button
              style={{
                padding: "12px 20px",
                background: "#1089cb",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontWeight: 500,
                opacity: replyMutation.isPending || !replyText.trim() ? 0.7 : 1,
              }}
              disabled={
                !canAccess("user_query.reply") || replyMutation.isPending || !replyText.trim()
              }
              onClick={() =>
                canAccess("user_query.reply") && replyMutation.mutate({ message: replyText })
              }
            >
              <Send size={16} />
              {replyMutation.isPending ? "Sending" : "Send"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ManageQuery = () => {
  const [view, setView] = useState("list");
  const [selectedQueryId, setSelectedQueryId] = useState(null);

  // UI States
  const [showFilters, setShowFilters] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [activeStatus, setActiveStatus] = useState("ALL"); // ALL, PENDING, RESOLVED

  // Search & Filter States
  const [tempFilters, setTempFilters] = useState({
    searchTerm: "",
    priority: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    searchTerm: "",
    priority: "",
  });

  const {
    search: quickSearch,
    setSearch: setQuickSearch,
    submitSearch,
    clearSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: (value) => {
      setAppliedFilters((previous) => ({ ...previous, searchTerm: value }));
      setTempFilters((previous) => ({ ...previous, searchTerm: value }));
      setCurrentPage(1);
    },
  });

  const handleApplyFilters = () => {
    const searchTerm = tempFilters.searchTerm.trim();
    const nextFilters = { ...tempFilters, searchTerm };
    setQuickSearch(searchTerm);
    submitSearch(searchTerm);
    setAppliedFilters(nextFilters);
    setTempFilters(nextFilters);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const handleResetFilters = () => {
    clearSearch();
    const reset = { searchTerm: "", priority: "" };
    setTempFilters(reset);
    setAppliedFilters(reset);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const [sortConfig, setSortConfig] = useState({
    key: "date",
    direction: "desc",
  });

  // Table Config
  const [visibleKeys, setVisibleKeys] = useState([
    "user",
    "subject",
    "category",
    "priority",
    "status",
    "date",
  ]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 17;

  const SORT_FIELD_MAP = {
    user: "requesterName",
    category: "category",
    priority: "priority",
    date: "createdAt",
  };

  const requestParams = {
    page: currentPage,
    limit: itemsPerPage,

    searchTerm: appliedFilters.searchTerm || undefined,

    priority: appliedFilters.priority || undefined,

    status: activeStatus === "ALL" ? undefined : activeStatus,

    isDeleted: false,

    sortBy: SORT_FIELD_MAP[sortConfig.key] || "createdAt",

    sortOrder: sortConfig.direction,
  };

  // Server-side listing
  const {
    data: queriesRes,
    isLoading,
    isFetching,
    refetch,
    isError: isQueriesError,
    error: queriesError,
  } = useQuery({
    queryKey: ["queries", "listing", requestParams],

    queryFn: () => fetchAllQueries(requestParams),
  });

  const paginatedData = Array.isArray(queriesRes?.data) ? queriesRes.data : [];

  const totalItems = Number(queriesRes?.total ?? 0);

  const totalPages = Math.max(1, Number(queriesRes?.totalPages ?? 0));

  const pageToShow = currentPage;

  // Handle deletion or changes to total records.
  useEffect(() => {
    if (queriesRes && !isFetching && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [queriesRes, isFetching, currentPage, totalPages]);

  if (isQueriesError) {
    console.error("Queries API Error:", queriesError);
  }

  // Handlers
  const handleView = (item) => {
    setSelectedQueryId(item._id?.$oid || item._id || item.id);
    setView("detail");
  };

  const handleBackToList = () => {
    setView("list");
    setSelectedQueryId(null);
  };

  const toggleColumn = (key) => {
    setVisibleKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const dynamicColumns = useMemo(() => {
    const cols = [];

    visibleKeys.forEach((key) => {
      const config = { ...MASTER_COLUMN_CONFIGS[key] };
      if (!config.key) return;

      if (key === "user") {
        config.render = (row) => {
          const req = row.requesterId || {};
          return (
            <div
              style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
              onClick={() => handleView(row)}
              className={styles.locationNameLink}
            >
              {req.profileImage ? (
                <img
                  src={req.profileImage}
                  alt=""
                  style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }}
                />
              ) : (
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background: "#e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#64748b",
                  }}
                >
                  <User size={16} />
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "14px", fontWeight: 500, lineHeight: "1.2" }}>
                  {req.fullName || "Anonymous"}
                </span>
              </div>
            </div>
          );
        };
      } else if (key === "subject") {
        config.render = (row) => (
          <div
            style={{
              maxWidth: "400px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: "13px",
              fontWeight: 500,
              color: "#334155",
            }}
            title={row.subject}
          >
            {row.subject || "No Subject"}
          </div>
        );
      } else if (key === "category") {
        config.render = (row) => (
          <span style={{ fontSize: "13px", color: "#64748b", textTransform: "capitalize" }}>
            {row.category?.toLowerCase() || "N/A"}
          </span>
        );
      } else if (key === "priority") {
        config.render = (row) => {
          const isHigh = row.priority === "HIGH";
          return (
            <span
              style={{
                fontSize: "12px",
                padding: "2px 8px",
                borderRadius: "12px",
                background: isHigh ? "#fef2f2" : "#f1f5f9",
                color: isHigh ? "#ef4444" : "#64748b",
                fontWeight: 500,
              }}
            >
              {row.priority}
            </span>
          );
        };
      } else if (key === "date") {
        config.render = (row) => (
          <span style={{ fontSize: "13px", color: "#64748b" }}>
            {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : "—"}
          </span>
        );
      } else if (key === "status") {
        config.render = (row) => {
          const isResolved = row.status === "RESOLVED";
          return (
            <span className={isResolved ? usersStyles.statusActive : usersStyles.statusInactive}>
              {isResolved ? "Resolved" : "Pending"}
            </span>
          );
        };
      }

      cols.push(config);
    });

    return cols;
  }, [visibleKeys]);

  const selection = useListingSelection(
    paginatedData,
    JSON.stringify([pageToShow, activeStatus, appliedFilters, sortConfig]),
    isLoading || isFetching || isQueriesError,
  );

  const handleExport = () => selection.runExport("/queries/export", "queryIds", "Queries_Report");
  if (view === "detail" && selectedQueryId) {
    return (
      <ErrorBoundary>
        <QueryDetailView queryId={selectedQueryId} onBack={handleBackToList} />
      </ErrorBoundary>
    );
  }

  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      {isLoading && <Loader fullPage={true} text="Loading Queries..." />}
      {isQueriesError && (
        <div
          style={{
            padding: "16px",
            background: "#fef2f2",
            color: "#dc2626",
            borderRadius: "8px",
            margin: "16px",
            border: "1px solid #fecaca",
          }}
        >
          ⚠️ Failed to load queries. Please check your connection and try again.
        </div>
      )}

      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Queries Management</h1>

        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search queries by ID or subject"
            className={listing.search}
          />

          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => {
                if (!showFilters) {
                  submitSearch(quickSearch);
                }

                setShowFilters(!showFilters);
              }}
            >
              <Filter size={14} /> Filter
              {(appliedFilters.searchTerm || appliedFilters.priority) && (
                <span className={styles.activeFilterDot}></span>
              )}
            </button>

            {showFilters && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowFilters(false)}
                />
                <div className={commonStyles.filterPopup}>
                  <div className={commonStyles.popupHeader}>
                    <span>Filter Queries</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowFilters(false)}
                    />
                  </div>
                  <div className={commonStyles.popupBody}>
                    <div className={commonStyles.inputBox}>
                      <label>Search Keyword</label>
                      <input
                        placeholder="Keyword in subject"
                        value={tempFilters.searchTerm}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, searchTerm: e.target.value })
                        }
                      />
                    </div>
                    <div className={styles.inputBox}>
                      <label>Priority</label>
                      <select
                        value={tempFilters.priority}
                        onChange={(e) =>
                          setTempFilters({ ...tempFilters, priority: e.target.value })
                        }
                      >
                        <option value="">All Priorities</option>
                        <option value="NORMAL">Normal</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </div>
                  </div>
                  <div className={commonStyles.popupFooter}>
                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>
                      Reset
                    </button>
                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>
                      Apply
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <PermissionGuard capabilities={["user_query.read", "user_query.export"]} match="ALL">
            <button
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled}
              title={selection.title}
              onClick={handleExport}
            >
              <Download size={14} /> {selection.label}
            </button>
          </PermissionGuard>

          {/* Column Manager */}
          <div className={`${commonStyles.relative} ${listing.popupAnchor}`}>
            <button
              className={commonStyles.secondaryBtn}
              onClick={() => setShowColManager(!showColManager)}
            >
              <Settings2 size={14} /> Settings
            </button>

            {showColManager && (
              <>
                <div
                  className={commonStyles.invisibleOverlay}
                  onClick={() => setShowColManager(false)}
                />
                <div className={`${commonStyles.colDropdown} ${listing.columnPopup}`}>
                  <div className={commonStyles.popupHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={14}
                      className={commonStyles.cursorPointer}
                      onClick={() => setShowColManager(false)}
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
                        {MASTER_COLUMN_CONFIGS[key].header}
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
        {["ALL", "PENDING", "RESOLVED"].map((s) => (
          <button
            key={s}
            className={activeStatus === s ? commonStyles.tabActive : commonStyles.tab}
            onClick={() => {
              setActiveStatus(s);
              setCurrentPage(1);
            }}
          >
            {s === "ALL" ? "All" : s === "PENDING" ? "Pending" : "Resolved"}
          </button>
        ))}
      </div>

      <div className={`${commonStyles.card} ${listing.card}`}>
        {isQueriesError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          <Table
            loading={isLoading || isFetching}
            columns={[selection.column, ...dynamicColumns]}
            data={isQueriesError ? [] : paginatedData}
            sortConfig={sortConfig}
            onSort={(key) => {
              setCurrentPage(1);
              setSortConfig((prev) => ({
                key,
                direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
              }));
            }}
          />
        </div>
        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              itemName="queries"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default ManageQuery;
