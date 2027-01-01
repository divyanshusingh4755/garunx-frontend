import { usePermission } from "../../hooks/usePermission";
import { Link } from "react-router-dom";
import listing from "../../styles/listing.module.css";
import useListingSelection from "../../components/UI/Table/useListingSelection";
import React, { useState, useMemo, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Clock, Banknote, XCircle, Download, Settings2, X } from "lucide-react";
import { toast } from "react-hot-toast";

import {
  fetchWithdrawals,
  approveWithdrawal,
  processingWithdrawal,
  markWithdrawalPaid,
  rejectWithdrawal,
} from "../../services/paymentServices";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import Loader from "../../components/UI/Loader/Loader";
import Modal from "../../components/UI/Modal/Modal";
import commonStyles from "../../styles/manageLayout.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";
import PermissionGuard from "../../components/RBAC/PermissionGuard";

const MASTER_COLUMN_CONFIGS = {
  requestedBy: { header: "Requested By", key: "ownerId", minWidth: "180px" },
  ownerRole: { header: "User Type", key: "ownerRole", minWidth: "100px" },
  withdrawalId: { header: "Withdrawal ID", key: "_id", minWidth: "180px" },
  amount: { header: "Amount (₹)", key: "amount", minWidth: "120px" },
  status: { header: "Status", key: "status", minWidth: "120px" },
  createdAt: { header: "Requested On", key: "createdAt", minWidth: "140px" },
};

const ManagePayment = () => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const actionLock = useRef(false);
  const refreshFinance = () =>
    Promise.allSettled(
      [
        "withdrawals",
        "withdrawal-detail",
        "finance-overview",
        "finance-reconciliation",
        "admin-ledger",
        "admin-ledger-detail",
        "admin-wallets",
        "admin-wallet",
        "admin-wallet-history",
      ].map((k) => queryClient.invalidateQueries({ queryKey: [k] })),
    );
  const [activeTab, setActiveTab] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit] = useState(17);
  const {
    search: quickSearch,
    debouncedSearch: appliedSearch,
    setSearch: setQuickSearch,
    submitSearch,
  } = useDebouncedSearch({
    delay: 400,
    onSearch: () => {
      setCurrentPage(1);
    },
  });
  const [showColManager, setShowColManager] = useState(false);
  const [processingModalState, setProcessingModalState] = useState({
    isOpen: false,
    withdrawalId: null,
    adminNotes: "",
  });
  const [rejectModalState, setRejectModalState] = useState({
    isOpen: false,
    withdrawalId: null,
    reason: "",
    adminNotes: "",
  });
  const [paidModalState, setPaidModalState] = useState({
    isOpen: false,
    withdrawalId: null,
    paymentMethod: "",
    paymentReference: "",
    adminNotes: "",
  });

  const [visibleKeys, setVisibleKeys] = useState([
    "requestedBy",
    "ownerRole",
    "withdrawalId",
    "amount",
    "status",
    "createdAt",
  ]);

  // Server-side listing parameters
  const requestParams = {
    page: currentPage,

    limit,

    searchTerm: appliedSearch || undefined,

    status: activeTab === "All" ? undefined : activeTab.toUpperCase(),

    sortOrder: "desc",
  };

  // Server-side search and pagination
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["withdrawals", "listing", requestParams],

    queryFn: () => fetchWithdrawals(requestParams),
  });

  // Records returned for the current page.
  const displayData = Array.isArray(data?.data) ? data.data : [];

  // Backend pagination metadata.
  const totalItems = Number(data?.total ?? 0);

  const totalPages = Math.max(1, Number(data?.totalPages ?? 0));

  const pageToShow = Math.min(currentPage, totalPages);

  const approveMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("wallet.withdrawal.approve")) {
        throw new Error("Access denied");
      }

      return approveWithdrawal(payload);
    },
    onSuccess: () => {
      toast.success("Withdrawal Approved");
      return refreshFinance();
    },
    onError: (err) => toast.error(err.message),
  });

  const processingMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("wallet.withdrawal.process")) {
        throw new Error("Access denied");
      }

      return processingWithdrawal(payload);
    },
    onSuccess: () => {
      toast.success("Withdrawal Processing");
      setProcessingModalState((prev) => ({ ...prev, isOpen: false }));
      return refreshFinance();
    },
    onError: (err) => toast.error(err.message || "Failed to mark as processing"),
  });

  const paidMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("wallet.withdrawal.complete")) {
        throw new Error("Access denied");
      }

      return markWithdrawalPaid(payload);
    },
    onSuccess: () => {
      toast.success("Withdrawal marked as Paid");
      setPaidModalState((prev) => ({ ...prev, isOpen: false }));
      return refreshFinance();
    },
    onError: (err) => toast.error(err.message || "Failed to mark withdrawal as paid"),
  });

  const rejectMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("wallet.withdrawal.reject")) {
        throw new Error("Access denied");
      }

      return rejectWithdrawal(payload);
    },
    onSuccess: () => {
      toast.success("Withdrawal Rejected");
      setRejectModalState((prev) => ({ ...prev, isOpen: false }));
      return refreshFinance();
    },
    onError: (err) => toast.error(err.message || "Failed to reject withdrawal"),
  });

  const anyBusy =
    approveMutation.isPending ||
    processingMutation.isPending ||
    paidMutation.isPending ||
    rejectMutation.isPending;
  const runAction = useCallback((mutation, payload) => {
    if (actionLock.current || anyBusy || isFetching || isError) return;
    actionLock.current = true;
    mutation.mutate(payload, {
      onSettled: () => {
        actionLock.current = false;
      },
    });
  }, [anyBusy, isFetching, isError]);
  const dynamicColumns = useMemo(() => {
    const cols = [];
    Object.keys(MASTER_COLUMN_CONFIGS)
      .filter((key) => visibleKeys.includes(key))
      .forEach((key) => {
        const config = { ...MASTER_COLUMN_CONFIGS[key] };

        if (key === "requestedBy") {
          config.render = (row) => {
            const owner = typeof row.ownerId === "object" ? row.ownerId : null;
            const name =
              owner?.fullName ||
              owner?.name ||
              (typeof row.ownerId === "string" ? row.ownerId : "—");
            const id = owner?._id || (typeof row.ownerId === "string" ? row.ownerId : null);
            const role = row.ownerRole || owner?.role;
            const path = role === "COORDINATOR" ? "coordinators" : role === "USER" ? "users" : null;
            if (path && id && /^[a-f0-9]{24}$/i.test(id))
              return (
                <Link
                  to={`/${path}/${id}`}
                  className={listing.userLink}
                  style={{ color: "#1089cb", textDecoration: "none" }}
                >
                  {name}
                </Link>
              );
            return (
              <span
                className={commonStyles.cellText}
                style={{ color: "#1b2559", whiteSpace: "nowrap" }}
              >
                {name}
              </span>
            );
          };
        } else if (key === "ownerRole") {
          config.render = (row) =>
            (row.ownerRole || row.ownerId?.role) === "USER"
              ? "Customer"
              : (row.ownerRole || row.ownerId?.role) === "COORDINATOR"
                ? "Coordinator"
                : "Unknown";
        } else if (key === "withdrawalId") {
          config.render = (row) =>
            row._id ? (
              <Link
                to={`/payments/withdrawals/${row._id}`}
                className={listing.userLink}
                style={{ color: "#1089cb", textDecoration: "none" }}
              >
                {row._id}
              </Link>
            ) : (
              "—"
            );
        } else if (key === "amount") {
          config.render = (row) => (
            <span className={commonStyles.cellText}>
              {typeof (row.amount ?? row.withdrawalAmount) === "number"
                ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
                    row.amount ?? row.withdrawalAmount,
                  )
                : "—"}
            </span>
          );
        } else if (key === "status") {
          config.render = (row) => {
            let color = "#64748b";
            let bg = "#f1f5f9";
            const s = (row.status || "").toUpperCase();
            if (s === "PENDING") {
              color = "#d97706";
              bg = "#fef3c7";
            }
            if (s === "APPROVED") {
              color = "#059669";
              bg = "#d1fae5";
            }
            if (s === "PROCESSING") {
              color = "#2563eb";
              bg = "#dbeafe";
            }
            if (s === "PAID") {
              color = "#16a34a";
              bg = "#dcfce7";
            }
            if (s === "REJECTED") {
              color = "#dc2626";
              bg = "#fef2f2";
            }

            return (
              <span
                style={{
                  padding: "4px 10px",
                  borderRadius: "12px",
                  background: bg,
                  color: color,
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                {s || "PENDING"}
              </span>
            );
          };
        } else if (key === "createdAt") {
          config.render = (row) => {
            const value = row.requestedAt ?? row.createdAt;

            const date = value ? new Date(value?.$date || value) : null;

            const formattedDate =
              date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString("en-GB") : "—";

            return <span className={commonStyles.cellDate}>{formattedDate}</span>;
          };
        } else {
          config.render = (row) => <span className={commonStyles.cellText}>{row[key]}</span>;
        }
        cols.push(config);
      });

    cols.push({
      header: "Actions",
      key: "actions",
      minWidth: "330px",
      render: (row) => {
        const s = (row.status || "UNKNOWN").toUpperCase();
        const rowId =
          row._id?.$oid ||
          (typeof row._id === "string" ? row._id : "") ||
          row.id ||
          row.withdrawalRequestId;
        const isApproving =
          approveMutation.isPending &&
          (approveMutation.variables === rowId || approveMutation.variables?.id === rowId);
        const isProcessing =
          processingMutation.isPending &&
          (processingMutation.variables === rowId || processingMutation.variables?.id === rowId);
        const isPaying =
          paidMutation.isPending &&
          (paidMutation.variables === rowId || paidMutation.variables?.id === rowId);
        const isRejecting =
          rejectMutation.isPending &&
          (rejectMutation.variables === rowId || rejectMutation.variables?.id === rowId);

        if (["PAID", "REJECTED", "CANCELLED"].includes(s))
          return (
            <Link
              to={`/payments/withdrawals/${rowId}`}
              className={listing.userLink}
              style={{ color: "#1089cb", textDecoration: "none" }}
            >
              View details
            </Link>
          );
        // Lifecycle status flags
        const isPending = s === "PENDING";
        const isApproved = s === "APPROVED";
        const isProcessingState = s === "PROCESSING";

        // Workflow rules:
        // 1. Approve: only enabled when PENDING
        const isApproveDisabled = anyBusy || isFetching || isError || isApproving || !isPending;

        // 2. Processing: enabled only when APPROVED (cannot process before approval)
        const isProcessingDisabled =
          anyBusy || isFetching || isError || isProcessing || !isApproved;

        // 3. Paid: enabled when APPROVED or PROCESSING (cannot pay before approval)
        const isPaidDisabled = anyBusy || isFetching || isError || isPaying || !isProcessingState;

        // 4. Reject: only enabled when PENDING (cannot reject once approved)
        const isRejectDisabled = anyBusy || isFetching || isError || isRejecting || !isPending;

        return (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              flexWrap: "nowrap",
              whiteSpace: "nowrap",
            }}
          >
            {/* 1. Approve Button */}
            {canAccess("wallet.withdrawal.approve") && (
              <button
                onClick={() => {
                  if (
                    canAccess("wallet.withdrawal.approve") &&
                    window.confirm("Approve this withdrawal request?")
                  )
                    runAction(approveMutation, rowId);
                }}
                disabled={isApproveDisabled}
                title={
                  isPending
                    ? "Approve Withdrawal"
                    : isApproved
                      ? "Already Approved"
                      : "Cannot approve in current status"
                }
                style={{
                  background: isApproved ? "#dcfce7" : "#f0fdf4",
                  color: "#16a34a",
                  border: "1px solid #16a34a",
                  borderRadius: "6px",
                  padding: "4px 8px",
                  cursor: isApproveDisabled ? "not-allowed" : "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  opacity: isApproveDisabled ? (isApproved ? 0.7 : 0.4) : 1,
                }}
              >
                <CheckCircle size={13} />
                {isApproving ? "Approving..." : "Approve"}
              </button>
            )}

            {/* 2. Processing Button */}
            {canAccess("wallet.withdrawal.process") && (
              <button
                onClick={() =>
                  setProcessingModalState({
                    isOpen: true,
                    withdrawalId: rowId,
                    adminNotes: "",
                  })
                }
                disabled={isProcessingDisabled}
                title={
                  isApproved
                    ? "Mark as Processing"
                    : isPending
                      ? "Approve first before processing"
                      : isProcessingState
                        ? "Already Processing"
                        : "Cannot process in current status"
                }
                style={{
                  background: isProcessingState ? "#dbeafe" : "#eff6ff",
                  color: "#2563eb",
                  border: "1px solid #2563eb",
                  borderRadius: "6px",
                  padding: "4px 8px",
                  cursor: isProcessingDisabled ? "not-allowed" : "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  opacity: isProcessingDisabled ? (isProcessingState ? 0.7 : 0.4) : 1,
                }}
              >
                <Clock size={13} />
                {isProcessing ? "Processing..." : "Processing"}
              </button>
            )}

            {/* 3. Paid Button */}
            {canAccess("wallet.withdrawal.complete") && (
              <button
                onClick={() =>
                  setPaidModalState({
                    isOpen: true,
                    withdrawalId: rowId,
                    paymentMethod: "",
                    paymentReference: "",
                    adminNotes: "",
                  })
                }
                disabled={isPaidDisabled}
                title={
                  isApproved || isProcessingState
                    ? "Mark as Paid"
                    : isPending
                      ? "Approve first before marking paid"
                      : s === "PAID"
                        ? "Already Paid"
                        : "Cannot pay in current status"
                }
                style={{
                  background: s === "PAID" ? "#ccfbf1" : "#f0fdfa",
                  color: "#0d9488",
                  border: "1px solid #0d9488",
                  borderRadius: "6px",
                  padding: "4px 8px",
                  cursor: isPaidDisabled ? "not-allowed" : "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  opacity: isPaidDisabled ? (s === "PAID" ? 0.7 : 0.4) : 1,
                }}
              >
                <Banknote size={13} />
                {isPaying ? "Paying..." : "Paid"}
              </button>
            )}

            {/* 4. Reject Button */}
            {canAccess("wallet.withdrawal.reject") && (
              <button
                onClick={() =>
                  setRejectModalState({
                    isOpen: true,
                    withdrawalId: rowId,
                    reason: "",
                    adminNotes: "",
                  })
                }
                disabled={isRejectDisabled}
                title={
                  isPending
                    ? "Reject Withdrawal"
                    : isApproved || isProcessingState || s === "PAID"
                      ? "Cannot reject once approved"
                      : "Already rejected"
                }
                style={{
                  background: s === "REJECTED" ? "#fee2e2" : "#fef2f2",
                  color: "#dc2626",
                  border: "1px solid #dc2626",
                  borderRadius: "6px",
                  padding: "4px 8px",
                  cursor: isRejectDisabled ? "not-allowed" : "pointer",
                  fontSize: "12px",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  opacity: isRejectDisabled ? (s === "REJECTED" ? 0.7 : 0.4) : 1,
                }}
              >
                <XCircle size={13} />
                {isRejecting ? "Rejecting..." : "Reject"}
              </button>
            )}
          </div>
        );
      },
    });

    return cols;
  }, [
    canAccess,
    visibleKeys,
    approveMutation,
    processingMutation,
    paidMutation,
    rejectMutation,
    anyBusy,
    isFetching,
    isError,
    runAction,
  ]);

  const selection = useListingSelection(
    displayData,
    JSON.stringify([pageToShow, activeTab, appliedSearch]),
    isLoading || isError || isFetching,
  );
  const handleExport = async () => {
    if (selection.disabled || !visibleKeys.length || !canAccess("wallet.withdrawal.read")) {
      return;
    }

    await selection.runExport(
      "/withdrawals/admin/export",

      "withdrawalIds",

      "Withdrawals_Report",

      {
        columns: visibleKeys,
      },
    );
  };
  return (
    <div className={`${commonStyles.pageContainer} ${listing.page}`}>
      <div className={commonStyles.header}>
        <h1 className={commonStyles.title}>Withdrawal Requests</h1>
        <div className={`${commonStyles.actions} ${listing.actions}`}>
          <SearchInput
            value={quickSearch}
            onChange={setQuickSearch}
            onSearch={submitSearch}
            ariaLabel="Search withdrawals"
            maxLength={100}
            className={listing.search}
          />

          <PermissionGuard
            capabilities={["wallet.withdrawal.read", "wallet.withdrawal.export"]}
            match="ALL"
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              disabled={selection.disabled || !visibleKeys.length}
              title={!visibleKeys.length ? "Select at least one export column" : selection.title}
              onClick={handleExport}
            >
              <Download size={14} />

              {selection.label}
            </button>
          </PermissionGuard>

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
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
                            )
                          }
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
        {["All", "Pending", "Approved", "Processing", "Paid", "Rejected", "Cancelled"].map(
          (tab) => (
            <button
              key={tab}
              className={activeTab === tab ? commonStyles.tabActive : commonStyles.tab}
              onClick={() => {
                setActiveTab(tab);
                setCurrentPage(1);
              }}
            >
              {tab}
            </button>
          ),
        )}
      </div>

      <div className={`${commonStyles.card} ${listing.card}`}>
        {isError && (
          <div className={listing.errorState}>
            Unable to load records.{" "}
            <button className={commonStyles.secondaryBtn} onClick={() => refetch()}>
              Retry
            </button>
          </div>
        )}
        <div className={`${listing.tableScroll} ${listing.selectionTable}`}>
          {isLoading || isFetching ? (
            <Loader text="Loading Withdrawals..." />
          ) : (
            <div style={{ minWidth: "1150px" }}>
              <Table
                loading={false}
                columns={[selection.column, ...dynamicColumns]}
                data={isError ? [] : displayData}
              />
            </div>
          )}
        </div>

        {totalPages >= 1 && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              itemName="withdrawals"
            />
          </div>
        )}
      </div>
      <Modal
        isOpen={canAccess("wallet.withdrawal.process") && processingModalState.isOpen}
        onClose={() => setProcessingModalState((prev) => ({ ...prev, isOpen: false }))}
        title="Mark as Processing"
        maxWidth="480px"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canAccess("wallet.withdrawal.process")) return;
            runAction(processingMutation, {
              id: processingModalState.withdrawalId,
              adminNotes: processingModalState.adminNotes,
            });
          }}
          style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "10px 0" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Admin Notes
            </label>
            <textarea
              rows={3}
              value={processingModalState.adminNotes}
              onChange={(e) =>
                setProcessingModalState((prev) => ({ ...prev, adminNotes: e.target.value }))
              }
              placeholder="e.g. Transfer initiated..."
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
                resize: "none",
              }}
            />
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => setProcessingModalState((prev) => ({ ...prev, isOpen: false }))}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={anyBusy || isFetching || isError}
              className={commonStyles.primaryBtn}
              style={{
                background: "#1089CB",
                color: "#fff",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {processingMutation.isPending ? "Updating..." : "Confirm Processing"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={canAccess("wallet.withdrawal.complete") && paidModalState.isOpen}
        onClose={() => setPaidModalState((prev) => ({ ...prev, isOpen: false }))}
        title="Mark Withdrawal as Paid"
        maxWidth="480px"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canAccess("wallet.withdrawal.complete")) return;
            if (
              !window.confirm(
                "Confirm that the actual bank transfer has been completed and the reference is correct.",
              )
            )
              return;
            runAction(paidMutation, {
              id: paidModalState.withdrawalId,
              paymentMethod: paidModalState.paymentMethod,
              paymentReference: paidModalState.paymentReference,
              adminNotes: paidModalState.adminNotes,
            });
          }}
          style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "10px 0" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Payment Method
            </label>
            <select
              value={paidModalState.paymentMethod}
              onChange={(e) =>
                setPaidModalState((prev) => ({ ...prev, paymentMethod: e.target.value }))
              }
              required
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
                background: "#fff",
              }}
            >
              <option value="">Select actual method</option>
              <option value="NEFT">NEFT</option>
              <option value="IMPS">IMPS</option>
              <option value="RTGS">RTGS</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">BANK TRANSFER</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Payment Reference (UTR / Trans ID)
            </label>
            <input
              type="text"
              required
              value={paidModalState.paymentReference}
              onChange={(e) =>
                setPaidModalState((prev) => ({ ...prev, paymentReference: e.target.value }))
              }
              placeholder="Enter UTR / Reference number..."
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Admin Notes
            </label>
            <textarea
              rows={3}
              value={paidModalState.adminNotes}
              onChange={(e) =>
                setPaidModalState((prev) => ({ ...prev, adminNotes: e.target.value }))
              }
              placeholder="Enter admin notes (optional)..."
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
                resize: "none",
              }}
            />
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => setPaidModalState((prev) => ({ ...prev, isOpen: false }))}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={anyBusy || isFetching || isError}
              className={commonStyles.primaryBtn}
              style={{
                background: "#1089CB",
                color: "#fff",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {paidMutation.isPending ? "Confirming..." : "Confirm Paid"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={canAccess("wallet.withdrawal.reject") && rejectModalState.isOpen}
        onClose={() => setRejectModalState((prev) => ({ ...prev, isOpen: false }))}
        title="Reject Withdrawal Request"
        maxWidth="480px"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canAccess("wallet.withdrawal.reject")) return;
            runAction(rejectMutation, {
              id: rejectModalState.withdrawalId,
              reason: rejectModalState.reason,
              adminNotes: rejectModalState.adminNotes,
            });
          }}
          style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "10px 0" }}
        >
          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Rejection Reason
            </label>
            <input
              type="text"
              required
              value={rejectModalState.reason}
              onChange={(e) => setRejectModalState((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="Enter reason for rejection..."
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
              }}
            />
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "13px",
                fontWeight: 600,
                color: "#2b3674",
                marginBottom: "6px",
              }}
            >
              Admin Notes
            </label>
            <textarea
              rows={3}
              value={rejectModalState.adminNotes}
              onChange={(e) =>
                setRejectModalState((prev) => ({ ...prev, adminNotes: e.target.value }))
              }
              placeholder="Enter admin notes (optional)..."
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #e0e5f2",
                fontSize: "14px",
                color: "#1b2559",
                outline: "none",
                resize: "none",
              }}
            />
          </div>

          <div
            style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}
          >
            <button
              type="button"
              className={commonStyles.secondaryBtn}
              onClick={() => setRejectModalState((prev) => ({ ...prev, isOpen: false }))}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={anyBusy || isFetching || isError}
              className={commonStyles.primaryBtn}
              style={{
                background: "#1089CB",
                color: "#fff",
                border: "none",
                padding: "8px 16px",
                borderRadius: "8px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {rejectMutation.isPending ? "Rejecting..." : "Confirm Reject"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ManagePayment;
