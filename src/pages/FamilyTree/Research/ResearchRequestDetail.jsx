import { usePermission } from "../../../hooks/usePermission";
import axios from "../../../api/axiosInstance";
import React, { useRef, useState } from "react";
import { ArrowLeft, RefreshCw, Wallet } from "lucide-react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchFamilyResearchRequestById } from "../../../services/familyResearchServices";
import Loader from "../../../components/UI/Loader/Loader";
import ResearchCompletion from "./ResearchCompletion";
import ResearchCancellation from "./ResearchCancellation";
import {
  formatStatus,
  formatDateTime,
  formatAmount,
  getEntityId,
  getEntityName,
} from "./researchUtils";
import detailStyles from "../../Service/serviceDetail.module.css";
import commonStyles from "../../../styles/manageLayout.module.css";

// --- Reusable detail field ---
const DetailField = ({ label, value }) => (
  <div className={detailStyles.detailRow}>
    <label className={detailStyles.fieldLabel}>{label.toUpperCase()}</label>
    <div className={detailStyles.descriptionValue}>{value ?? "—"}</div>
  </div>
);

const DetailSection = ({ children }) => <div className={detailStyles.topInfoRow}>{children}</div>;

// Use the canonical tree owner, never the requesting customer.
const getFamilyTreePath = (owner, member) => {
  const ownerId = getEntityId(owner);
  if (!/^[a-f\d]{24}$/i.test(ownerId || "")) return null;

  const path = `/family-tree/trees/${ownerId}`;
  if (member === undefined) return path;

  const memberId = getEntityId(member);
  if (member?.isDeleted || !/^[a-f\d]{24}$/i.test(memberId || "")) {
    return null;
  }

  return `${path}?${new URLSearchParams({ memberId }).toString()}`;
};

const FamilyTreeLink = ({ to, children }) =>
  to ? (
    <Link className={commonStyles.clickableName} to={to}>
      {children ?? "—"}
    </Link>
  ) : (
    (children ?? "—")
  );

const StatusValue = ({ status }) => formatStatus(status);

const ResearchRequestDetail = () => {
  const { requestId } = useParams();
  const { canAccess } = usePermission();
  const operationLock = useRef(false);
  const [activeTab, setActiveTab] = useState("Request Details");
  const navigate = useNavigate();

  // --- Fetch Research Request ---
  const {
    data: apiResponse,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["familyResearchRequest", requestId],
    queryFn: () => fetchFamilyResearchRequestById(requestId),
    enabled: Boolean(requestId),
    retry: false,
  });

  const request = apiResponse?.data;

  const customer = request?.customerId;
  const treeOwner = request?.treeOwnerId;
  const createdBy = request?.createdBy;
  const relatedMember = request?.relatedToMemberId;
  const resultMember = request?.resultMemberId;
  const payment = request?.payment;
  const refund = request?.refund;
  const walletTxId = getEntityId(refund?.walletTransactionId);
  const ledger = useQuery({
    queryKey: ["admin-ledger-detail", walletTxId],
    enabled: canAccess("finance.ledger_read") && Boolean(walletTxId) && activeTab === "Refund",
    retry: false,
    queryFn: async () => (await axios.get(`/wallet/admin/transactions/${walletTxId}`)).data,
  });
  const tx = ledger.data?.data;
  const matches =
    tx &&
    tx.type === "FAMILY_RESEARCH_REFUND" &&
    tx.direction === "CREDIT" &&
    tx.ownerRole === "USER" &&
    Boolean(refund?.refundId) &&
    tx.reference === refund.refundId &&
    getEntityId(tx) === walletTxId &&
    getEntityId(tx.familyResearchRequestId) === requestId &&
    getEntityId(tx.ownerId) === getEntityId(customer) &&
    typeof tx.amount === "number" &&
    typeof refund?.amount === "number" &&
    Math.abs(tx.amount - refund.amount) < 0.005;

  return (
    <div className={detailStyles.container}>
      {/* --- Page Header --- */}
      <div className={commonStyles.header}>
        <h1 className={detailStyles.tableTitle}>Research Request Details</h1>

        {canAccess("family_research.refund") &&
          request?.status === "CANCELLED" &&
          request?.payment?.status === "REFUND_PENDING" &&
          request?.refund?.status === "PENDING" && (
            <button
              type="button"
              className={commonStyles.primaryBtn}
              onClick={() => navigate("/family-tree/research-refunds")}
            >
              <Wallet size={16} />
              Manage Refund
            </button>
          )}

        <div className={commonStyles.actions}>
          <button
            type="button"
            className={commonStyles.secondaryBtn}
            onClick={() => refetch()}
            disabled={isFetching || !requestId}
          >
            <RefreshCw size={16} className={isFetching ? commonStyles.spin : ""} />
            Refresh
          </button>

          <button
            type="button"
            className={commonStyles.backBtn}
            onClick={() => navigate("/family-tree/research-requests")}
          >
            <ArrowLeft size={18} />
            Back
          </button>
        </div>
      </div>

      {/* --- Loading State --- */}
      {isLoading ? (
        <Loader fullPage={true} text="Loading Research Request..." />
      ) : isError || !request ? (
        /* --- Error State --- */
        <div className="gx-form-card">
          <p>{error?.response?.data?.message || error?.message || "Research request not found"}</p>

          <button
            type="button"
            className={commonStyles.secondaryBtn}
            onClick={() => refetch()}
            disabled={isFetching || !requestId}
          >
            Retry
          </button>
        </div>
      ) : (
        <div>
          <div className={detailStyles.tabNav} role="tablist" aria-label="Research details">
            {[
              "Request Details",
              "Customer Details",
              "Family Member",
              "Payment",
              "Research Actions",
              "Refund",
            ].map((tab) => (
              <span
                key={tab}
                role="tab"
                tabIndex={0}
                aria-selected={activeTab === tab}
                className={activeTab === tab ? detailStyles.activeTab : ""}
                onClick={() => setActiveTab(tab)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveTab(tab);
                  }
                }}
              >
                {tab}
              </span>
            ))}
          </div>
          <div hidden={activeTab !== "Request Details"}>
            <div className={detailStyles.detailsMainGrid}>
              {/* --- 1. Research Overview --- */}
              <DetailSection>
                <DetailField label="Request ID" value={request.requestId || getEntityId(request)} />

                <DetailField
                  label="Research Status"
                  value={<StatusValue status={request.status} />}
                />

                <DetailField
                  label="Research Amount"
                  value={formatAmount(request.amount, request.currency)}
                />

                <DetailField
                  label="Payment Status"
                  value={<StatusValue status={payment?.status} />}
                />

                <DetailField label="Created On" value={formatDateTime(request.createdAt)} />

                <DetailField label="Last Updated" value={formatDateTime(request.updatedAt)} />
              </DetailSection>

              <DetailField
                label="Research Description"
                value={request.description || "No description provided."}
              />
            </div>
          </div>
          <div hidden={activeTab !== "Customer Details"}>
            <div className={detailStyles.detailsMainGrid}>
              {/* --- 2. Customer Information --- */}
              <DetailSection>
                <DetailField label="Customer Name" value={getEntityName(customer)} />
                <DetailField label="Customer ID" value={getEntityId(customer)} />
                <DetailField label="Email Address" value={customer?.email} />
                <DetailField label="Phone Number" value={customer?.phoneNumber} />

                <DetailField
                  label="Tree Owner"
                  value={
                    <FamilyTreeLink to={getFamilyTreePath(treeOwner)}>
                      {getEntityName(treeOwner)}
                    </FamilyTreeLink>
                  }
                />

                <DetailField
                  label="Tree Owner ID"
                  value={
                    <FamilyTreeLink to={getFamilyTreePath(treeOwner)}>
                      {getEntityId(treeOwner)}
                    </FamilyTreeLink>
                  }
                />
              </DetailSection>

              {/* --- 3. Request Source --- */}
              <DetailSection>
                <DetailField label="Created By" value={getEntityName(createdBy)} />
                <DetailField label="Created By ID" value={getEntityId(createdBy)} />
                <DetailField label="Creator Role" value={formatStatus(createdBy?.role)} />
                <DetailField
                  label="Booking ID"
                  value={getEntityId(request.bookingId) || "Independent Research"}
                />
              </DetailSection>
            </div>
          </div>
          <div hidden={activeTab !== "Family Member"}>
            {/* --- 4. Related Family Member --- */}
            <div className={detailStyles.detailsMainGrid}>
              <DetailSection>
                <DetailField
                  label="Family Member Name"
                  value={
                    <FamilyTreeLink to={getFamilyTreePath(treeOwner, relatedMember ?? null)}>
                      {getEntityName(relatedMember)}
                    </FamilyTreeLink>
                  }
                />

                <DetailField
                  label="Family Member ID"
                  value={
                    <FamilyTreeLink to={getFamilyTreePath(treeOwner, relatedMember ?? null)}>
                      {getEntityId(relatedMember)}
                    </FamilyTreeLink>
                  }
                />

                <DetailField
                  label="Relation To Tree Owner"
                  value={formatStatus(relatedMember?.relation)}
                />
                <DetailField label="Gender" value={relatedMember?.gender} />
                <DetailField
                  label="Requested Relationship"
                  value={formatStatus(request.relationshipToMember)}
                />

                <DetailField
                  label="Member Status"
                  value={
                    relatedMember?.isDeleted === true
                      ? "Deleted"
                      : relatedMember?.isDeleted === false
                        ? "Active"
                        : "Unavailable"
                  }
                />
              </DetailSection>
            </div>
          </div>
          <div hidden={activeTab !== "Payment"}>
            {/* --- 6. Payment Information --- */}
            <div className={detailStyles.detailsMainGrid}>
              <DetailSection>
                <DetailField
                  label="Payment Status"
                  value={<StatusValue status={payment?.status} />}
                />
                <DetailField label="Payment Provider" value={formatStatus(payment?.provider)} />
                <DetailField
                  label="Research Amount"
                  value={formatAmount(request.amount, request.currency)}
                />
                <DetailField label="Payment Order ID" value={payment?.orderId} />
                <DetailField label="Provider Payment ID" value={payment?.providerPaymentId} />
                <DetailField label="Payment Method" value={formatStatus(payment?.paymentMethod)} />
                <DetailField label="Paid On" value={formatDateTime(payment?.paidAt)} />
                <DetailField
                  label="Reconciliation state"
                  value={formatStatus(payment?.reconciliationState)}
                />
                <DetailField label="Order version" value={payment?.orderVersion} />
                <DetailField
                  label="Previous order IDs"
                  value={payment?.previousOrderIds?.join(", ") || "—"}
                />
                <DetailField
                  label="Last reconciliation"
                  value={formatDateTime(payment?.reconciliationCheckedAt)}
                />
                {canAccess("finance.refund_read") && (
                  <DetailField
                    label="Payment incidents"
                    value={<Link to="/payments/incidents">Review incidents</Link>}
                  />
                )}
              </DetailSection>
            </div>
          </div>
          <div hidden={activeTab !== "Research Actions"}>
            <div className={detailStyles.detailsMainGrid}>
              {request.status === "PENDING_PAYMENT" && (
                <p>Payment is pending. Research cannot be completed yet.</p>
              )}
              {/* --- Research Completion Actions --- */}
              {request.status === "IN_PROGRESS" && request.payment?.status === "PAID" && (
                <ResearchCompletion
                  key={requestId}
                  request={request}
                  requestId={requestId}
                  operationLockRef={operationLock}
                />
              )}

              {/* --- Research Cancellation Actions --- */}
              <ResearchCancellation
                key={`cancel-${requestId}`}
                request={request}
                requestId={requestId}
                operationLockRef={operationLock}
              />

              {/* --- 7. Completion Information --- */}
              {request.status === "COMPLETED" && (
                <DetailSection>
                  <DetailField
                    label="Researched Member Name"
                    value={
                      <FamilyTreeLink to={getFamilyTreePath(treeOwner, resultMember ?? null)}>
                        {getEntityName(resultMember)}
                      </FamilyTreeLink>
                    }
                  />

                  <DetailField
                    label="Result Member ID"
                    value={
                      <FamilyTreeLink to={getFamilyTreePath(treeOwner, resultMember ?? null)}>
                        {getEntityId(resultMember)}
                      </FamilyTreeLink>
                    }
                  />

                  <DetailField label="Relation" value={formatStatus(resultMember?.relation)} />
                  <DetailField label="Gender" value={resultMember?.gender} />
                  <DetailField label="Completed By" value={getEntityName(request.completedBy)} />
                  <DetailField label="Completed On" value={formatDateTime(request.completedAt)} />
                  <DetailField label="Admin Notes" value={request.adminNotes} />
                </DetailSection>
              )}

              {/* --- 8. Cancellation Information --- */}
              {request.status === "CANCELLED" && (
                <DetailSection>
                  <DetailField label="Cancelled By" value={getEntityName(request.cancelledBy)} />
                  <DetailField label="Cancelled On" value={formatDateTime(request.cancelledAt)} />
                  <DetailField label="Cancellation Reason" value={request.cancellationReason} />
                </DetailSection>
              )}
            </div>
          </div>
          <div hidden={activeTab !== "Refund"}>
            {!refund && <p>No refund information available.</p>}
            {/* --- 9. Refund Information --- */}
            {refund && (
              <div className={detailStyles.detailsMainGrid}>
                <DetailSection>
                  <DetailField label="Refund ID" value={refund.refundId} />
                  <DetailField
                    label="Refund Status"
                    value={<StatusValue status={refund.status} />}
                  />
                  <DetailField
                    label="Refund Amount"
                    value={formatAmount(refund.amount, request.currency)}
                  />
                  <DetailField label="Refund Reason" value={refund.reason} />
                  <DetailField label="Initiated By" value={getEntityId(refund.initiatedBy)} />
                  <DetailField label="Initiated On" value={formatDateTime(refund.initiatedAt)} />
                  <DetailField label="Processed By" value={getEntityId(refund.processedBy)} />
                  <DetailField label="Refunded On" value={formatDateTime(refund.refundedAt)} />
                  <DetailField
                    label="Wallet Transaction ID"
                    value={
                      walletTxId && canAccess("finance.ledger_read") ? (
                        <Link to={`/payments/transactions/${walletTxId}`}>{walletTxId}</Link>
                      ) : (
                        walletTxId
                      )
                    }
                  />

                  {walletTxId && canAccess("finance.ledger_read") && activeTab === "Refund" && (
                    <DetailField
                      label="Wallet credit verification"
                      value={
                        ledger.isError
                          ? "Unavailable — retry using the transaction link"
                          : ledger.isFetching || !ledger.data
                            ? "Checking…"
                            : tx
                              ? matches
                                ? "Matched"
                                : "Needs review"
                              : "Unavailable"
                      }
                    />
                  )}
                  {refund.failureReason && (
                    <DetailField label="Refund Failure Reason" value={refund.failureReason} />
                  )}
                </DetailSection>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResearchRequestDetail;
