import { usePermission } from "../../hooks/usePermission";
import React, { useState } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  getBookingDetail,
  getBookingSupplement,
  bookingError,
} from "../../services/bookingServices";
import { BookingLifecycle, BookingActionPanel, BookingInvoice } from "./BookingOperations";
import ops from "./bookingOperations.module.css";
import FamilyTreeDetail from "../FamilyTree/Trees/FamilyTreeDetail";
import { Edit, Check, ChevronDown, ChevronUp } from "lucide-react";
import styles from "./bookingDetail.module.css";
import Loader from "../../components/UI/Loader/Loader";

// Accordion Component
const Accordion = ({ title, children, defaultOpen = true }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={styles.accordion}>
      <div className={styles.accordionHeader} onClick={() => setIsOpen(!isOpen)}>
        <h3 className={styles.accordionTitle}>{title}</h3>
        {isOpen ? (
          <ChevronUp className={styles.accordionIcon} size={20} />
        ) : (
          <ChevronDown className={styles.accordionIcon} size={20} />
        )}
      </div>
      {isOpen && <div className={styles.accordionContent}>{children}</div>}
    </div>
  );
};

// Financial values are frozen backend snapshots, not client-side estimates.
const formatMoney = (value, currency = "INR") => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency || ""}`.trim();
  }
};
const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN");
};
const formatStatus = (value) =>
  typeof value === "string" && value
    ? value
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/^./, (c) => c.toUpperCase())
    : "—";

const CoordinatorLink = ({ booking }) => {
  const assigned = booking.assignment?.assignedCoordinatorId;
  const settled = booking.coordinatorSettlement?.coordinatorId;
  const idOf = (value) => (typeof value === "string" ? value : value?._id);
  const id = idOf(assigned) || idOf(settled);
  const name = assigned?.fullName || (idOf(settled) === id ? settled?.fullName : null) || id;
  return id && /^[a-f0-9]{24}$/i.test(id) ? (
    <Link to={`/coordinators/${id}`} style={{ color: "#1089cb" }}>
      {name}
    </Link>
  ) : (
    "Not assigned"
  );
};

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const percent = (value) =>
  finite(value)
    ? `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}%`
    : "—";
const serviceRows = (entries) =>
  (Array.isArray(entries) ? entries : [])
    .flatMap((entry) => {
      if (entry.entryType === "SERVICE" && entry.serviceConfiguration) {
        return [{ service: entry.serviceConfiguration, role: "Standalone", packageName: "—" }];
      }
      const pack = entry.packageConfiguration;
      if (entry.entryType !== "PACKAGE" || !pack) return [];
      return [
        ...(pack.selectedServices || []).map((service) => ({
          service,
          role: "Included",
          packageName: pack.packageSnapshot?.name,
        })),
        ...(pack.addonServices || []).map((service) => ({
          service,
          role: "Add-on",
          packageName: pack.packageSnapshot?.name,
        })),
      ];
    })
    .map(({ service, role, packageName }) => {
      const p = service.pricing || {};
      const base = p.tax?.taxableAmount ?? p.taxSummary?.taxableAmount;
      return {
        name: service.serviceSnapshot?.name || service.serviceId || "Unknown service",
        role,
        packageName,
        original: p.priceBeforeDiscount,
        discount: p.discountAmount,
        base,
        rate: p.commissionPercentage,
        commission: p.commissionAmount,
        payable: finite(base) && finite(p.commissionAmount) ? base - p.commissionAmount : undefined,
        tax: p.tax?.totalTax ?? p.taxSummary?.totalTax,
        total: p.finalAmount,
      };
    });

const PaymentDistribution = ({ booking, renderRow }) => {
  const pricing = booking.pricing || {};
  const payment = booking.payment || {};
  const settlement = booking.coordinatorSettlement || {};
  const { canAccess } = usePermission();
  const tax = pricing.taxSummary || {};
  const money = (value) => formatMoney(value, payment.currency);
  const rows = serviceRows(booking.entries);
  const effectiveRate =
    finite(pricing.commissionBaseAmount) &&
    pricing.commissionBaseAmount > 0 &&
    finite(pricing.commissionAmount)
      ? (pricing.commissionAmount / pricing.commissionBaseAmount) * 100
      : undefined;
  const totals = Object.fromEntries(
    ["original", "discount", "base", "commission", "payable", "tax", "total"].map((key) => [
      key,
      rows.length && rows.every((row) => finite(row[key]))
        ? rows.reduce((sum, row) => sum + row[key], 0)
        : undefined,
    ]),
  );
  const checks = [
    [totals.base, pricing.commissionBaseAmount],
    [totals.commission, pricing.commissionAmount],
    [totals.payable, pricing.coordinatorPayableAmount],
    [totals.tax, tax.totalTax],
    [totals.total, pricing.grandTotal],
  ];
  const complete = checks.every((pair) => pair.every(finite));
  const reconciled = complete && checks.every(([a, b]) => Math.abs(a - b) < 0.005);
  const refunds = Array.isArray(payment.refunds) ? payment.refunds : [];
  const netReceived =
    typeof payment.amountPaid === "number" && typeof payment.refundAmount === "number"
      ? payment.amountPaid - payment.refundAmount
      : undefined;
  return (
    <div className={styles.tabContent}>
      <Accordion title="Payment Summary">
        <div className={styles.grid2Col}>
          {renderRow("Booking Total", money(pricing.grandTotal))}
          {renderRow("Payment Status", formatStatus(payment.status))}
          {renderRow("Amount Paid", money(payment.amountPaid))}
          {renderRow("Amount Refunded", money(payment.refundAmount))}
          {renderRow("Net Payment After Refunds", money(netReceived))}
          {renderRow("Payment Method", formatStatus(payment.method || payment.paymentMethod))}
          {renderRow("Payment Gateway", payment.gateway)}
          {renderRow("Paid At", formatDate(payment.paidAt))}
          {renderRow("Order Reference", payment.providerOrderId)}
          {renderRow("Payment Reference", payment.providerPaymentId)}
        </div>
      </Accordion>
      <Accordion title="Pricing & Tax Breakdown">
        <div className={styles.grid2Col}>
          {renderRow("Base Amount", money(pricing.baseAmount))}
          {renderRow("Add-on Amount", money(pricing.addonAmount))}
          {renderRow("Subtotal", money(pricing.subtotal))}
          {renderRow("Coupon Code", pricing.couponCode)}
          {renderRow("Discount", money(pricing.discountAmount))}
          {renderRow("Taxable Amount", money(tax.taxableAmount))}
          {renderRow("CGST", money(tax.cgstAmount))}
          {renderRow("SGST", money(tax.sgstAmount))}
          {renderRow("IGST", money(tax.igstAmount))}
          {renderRow("Total Tax", money(tax.totalTax))}
          {renderRow("Grand Total", money(pricing.grandTotal))}
        </div>
      </Accordion>
      <Accordion title="Commission & Coordinator Distribution">
        <div className={styles.grid2Col}>
          {renderRow("Commissionable Amount", money(pricing.commissionBaseAmount))}
          {renderRow("Actual Blended Commission Rate", percent(effectiveRate))}
          {renderRow("Reference Commission Rate", percent(pricing.commissionPercentage))}
          {renderRow("GarunX Commission", money(pricing.commissionAmount))}
          {renderRow("Coordinator Earnings", money(pricing.coordinatorPayableAmount))}
        </div>
        <p className={styles.distributionNote}>
          The actual blended commission rate is calculated using individual service and add-on
          commission rates and may differ from the reference commission rate. Booked amounts are
          pricing snapshots, not confirmation of funds transferred.
        </p>
      </Accordion>
      <Accordion title="Service-wise Commission Breakdown">
        {rows.length ? (
          <>
            <div className={styles.distributionTableWrap}>
              <table
                data-admin-table
                className={`${styles.relatedTable} ${styles.commissionTable}`}
              >
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Role</th>
                    <th scope="col">Original Price</th>
                    <th scope="col">Discount</th>
                    <th scope="col">Taxable Amount</th>
                    <th scope="col">Rate</th>
                    <th scope="col">Admin Commission</th>
                    <th scope="col">Coordinator Earning</th>
                    <th scope="col">GST</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      <td>
                        {row.name}
                        {row.packageName && row.packageName !== "—" && (
                          <small className={styles.commissionPackage}>{row.packageName}</small>
                        )}
                      </td>
                      <td>{row.role}</td>
                      <td>{money(row.original)}</td>
                      <td>{money(row.discount)}</td>
                      <td>{money(row.base)}</td>
                      <td>{percent(row.rate)}</td>
                      <td>{money(row.commission)}</td>
                      <td>{money(row.payable)}</td>
                      <td>{money(row.tax)}</td>
                      <td>{money(row.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>
                      Service totals
                    </th>
                    <td>{money(totals.original)}</td>
                    <td>{money(totals.discount)}</td>
                    <td>{money(totals.base)}</td>
                    <td>{percent(effectiveRate)}</td>
                    <td>{money(totals.commission)}</td>
                    <td>{money(totals.payable)}</td>
                    <td>{money(totals.tax)}</td>
                    <td>{money(totals.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className={styles.distributionNote} role="status">
              {!complete
                ? "Reconciliation unavailable: some pricing snapshots are missing."
                : reconciled
                  ? "Service totals match the booking pricing snapshot."
                  : "Service totals differ from the booking snapshot. Review pricing before settlement."}
            </p>
            <p className={styles.distributionNote}>
              Service earnings are calculated from stored taxable amounts less stored commission.
              These are booked amounts, not actual wallet credits or bank payouts.
            </p>
          </>
        ) : (
          <div className={styles.emptyState}>No service pricing snapshots available.</div>
        )}
      </Accordion>
      <Accordion title="Coordinator Wallet Settlement">
        <div className={styles.grid2Col}>
          {renderRow("Coordinator", <CoordinatorLink booking={booking} />)}
          {renderRow("Settlement Status", formatStatus(settlement.status))}
          {renderRow("Settlement Payable", money(settlement.payableAmount))}
          {renderRow(
            "Wallet Transaction ID",
            settlement.walletTransactionId && canAccess("finance.ledger_read") ? (
              <Link
                style={{ color: "#1089cb", textDecoration: "none" }}
                to={`/payments/transactions/${settlement.walletTransactionId}`}
              >
                {settlement.walletTransactionId}
              </Link>
            ) : (
              settlement.walletTransactionId || "—"
            ),
          )}
          {renderRow("Credited At", formatDate(settlement.creditedAt))}
          {renderRow("Reversed Amount", money(settlement.reversedAmount))}
          {renderRow("Reversed At", formatDate(settlement.reversedAt))}
          {renderRow("Refund approved amount", money(settlement.refundApprovedAmount))}
          {renderRow("Settlement completed at", formatDate(settlement.settledAt))}
          {renderRow(
            "Reversal ledger transactions",
            (settlement.reversalWalletTransactionIds || []).length ? (
              <div>
                {settlement.reversalWalletTransactionIds.map((id) => (
                  <div key={id}>
                    {canAccess("finance.ledger_read") ? (
                      <Link to={`/payments/transactions/${id}`}>{id}</Link>
                    ) : (
                      id
                    )}
                  </div>
                ))}
              </div>
            ) : (
              "—"
            ),
          )}
          {canAccess("finance.refund_read") &&
            renderRow("Payment incidents", <Link to="/payments/incidents">Review incidents</Link>)}
        </div>
        <p className={styles.distributionNote}>
          Wallet credit is not a bank payout. Withdrawals are managed separately.
        </p>
      </Accordion>
      <Accordion title="Refund History">
        {refunds.length ? (
          <div className={styles.distributionTableWrap}>
            <table data-admin-table className={styles.relatedTable}>
              <thead>
                <tr>
                  <th>Refund ID</th>
                  <th>Amount</th>
                  <th>Destination</th>
                  <th>Refunded At</th>
                  <th>Wallet Transaction ID</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((refund, index) => (
                  <tr key={refund.refundId || index}>
                    <td>{refund.refundId || "—"}</td>
                    <td>{money(refund.amount)}</td>
                    <td>{formatStatus(refund.destination)}</td>
                    <td>{formatDate(refund.refundedAt)}</td>
                    <td>
                      {refund.walletTransactionId ? (
                        <Link
                          style={{ color: "#1089cb", textDecoration: "none" }}
                          to={`/payments/transactions/${refund.walletTransactionId}`}
                        >
                          {refund.walletTransactionId}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{refund.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.emptyState}>No refund records available for this booking.</div>
        )}
      </Accordion>
    </div>
  );
};

const BookingDetailContent = ({ id, initialTab }) => {
  const { canAccess } = usePermission();
  const canReadFamilyTree = canAccess("family_tree.read_any");
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(initialTab);
  const detail = useQuery({
    queryKey: ["booking", id],
    queryFn: () => getBookingDetail(id),
    enabled: !!id,
    retry: false,
  });
  const raw = detail.data;
  const supplement = useQuery({
    queryKey: ["bookingSupplement", id, raw?.bookingReference],
    queryFn: () => getBookingSupplement(id, raw.bookingReference),
    enabled: Boolean(raw?.bookingReference),
    retry: false,
  });
  // Keep the richer detail DTO (assignment request rounds, notes, etc.) and add only
  // fields omitted by it. Never present stale supplement fields as actionable.
  const extra = supplement.data;
  const booking = raw && {
    ...raw,
    userId: raw.userId || extra?.userId,
    beneficiaryUserId: raw.beneficiaryUserId || extra?.beneficiaryUserId,
    bookingFor: raw.bookingFor || extra?.bookingFor,
    lifecycleReview: extra?.lifecycleReview,
    paymentExpiresAt: extra?.paymentExpiresAt,
    payment: { ...raw.payment, reconciliationState: extra?.payment?.reconciliationState },
  };
  const refresh = async () => Promise.allSettled([detail.refetch(), supplement.refetch()]);
  const asId = (value) => {
    const candidate = typeof value === "string" ? value : value?._id;
    return typeof candidate === "string" && /^[a-f0-9]{24}$/i.test(candidate) ? candidate : null;
  };
  const userId =
    booking?.bookingFor === "OTHER"
      ? asId(booking?.beneficiaryUserId)
      : booking?.bookingFor
        ? asId(booking?.userId)
        : null;
  const isOwnerLoading = !userId && supplement.isLoading;
  const isOwnerError = !userId && supplement.isError;
  const refetchOwner = supplement.refetch;
  if (detail.isLoading) return <Loader fullPage text="Loading Booking Details..." />;
  if (detail.isError)
    return (
      <div className={ops.error} role="alert">
        {bookingError(detail.error)}{" "}
        <button className={ops.btn} onClick={() => detail.refetch()}>
          Retry
        </button>{" "}
        <Link to="/bookings">All bookings</Link>
      </div>
    );
  if (!booking) return <div className={styles.errorState}>Booking not found</div>;

  // Render Information Row Helper
  const renderRow = (label, value, isLink = false) => (
    <div className={styles.infoRow}>
      <div className={styles.infoLabel}>{label}</div>
      <div className={styles.infoValue}>
        {isLink ? <span className={styles.infoLink}>{value ?? "-"}</span> : (value ?? "-")}
      </div>
    </div>
  );

  // Tabs structure
  const tabs = [
    "Details",
    "Assignment & lifecycle",
    "Review & resolution",
    "Media & Gallery",
    "Family Tree",
    "Payment Distribution",
    "Invoice",
  ].filter((tab) => tab !== "Family Tree" || canReadFamilyTree);

  const MILESTONE_DEFINITIONS = [
    { code: "CREATED", label: "Booking Created", icon: <Check size={16} /> },
    { code: "COORDINATOR_ARRIVED", label: "Coordinator Arrived" },
    { code: "OTP_VERIFIED", label: "OTP Verified" },
    { code: "SERVICE_STARTED", label: "Service Started" },
    { code: "ALL_SERVICES_COMPLETED", label: "Services Completed" },
    { code: "FINAL_REPORT_GENERATED", label: "Final Report" },
  ];

  const completedMilestoneCodes = booking?.execution?.milestones?.map((m) => m.code) || [];

  // Find the first milestone that is NOT completed
  let firstUncompletedIndex = MILESTONE_DEFINITIONS.length; // Default to all completed
  if (booking?.status !== "COMPLETED") {
    firstUncompletedIndex = MILESTONE_DEFINITIONS.findIndex(
      (def) => def.code !== "CREATED" && !completedMilestoneCodes.includes(def.code),
    );
    if (firstUncompletedIndex === -1) firstUncompletedIndex = MILESTONE_DEFINITIONS.length;
  }

  return (
    <div className={styles.container}>
      <div className={ops.header} style={{ marginBottom: 14 }}>
        <div>
          <Link to="/bookings">All bookings</Link>
          <h1>Booking {booking.bookingReference || id}</h1>
          <div className={ops.sub}>{formatStatus(booking.status)}</div>
        </div>
        <button className={ops.btn} onClick={refresh}>
          Refresh
        </button>
      </div>
      {/* Top Header Card - Milestone Progress */}
      <div className={styles.headerCard}>
        {/* <div className={styles.headerTop}>
          <div className={styles.bookingIdBadge}>
            <div style={{ backgroundColor: "#015F9D", padding: "4px", borderRadius: "4px", display: "flex" }}>
              <Check size={16} color="white" />
            </div>
            Booking ID : {booking.bookingReference || booking.bookingId || booking._id}
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button className={styles.editBtn}>
              <Edit size={16} /> Edit
            </button>
            <button className={styles.markCompleteBtn} style={{ marginLeft: 0 }}>
              Mark Complete
            </button>
          </div>
        </div> */}

        <div className={styles.progressWrapper}>
          <div style={{ flex: 1, overflowX: "auto", paddingBottom: "10px" }}>
            <div
              className={styles.progressSteps}
              style={{ minWidth: "max-content", paddingRight: "20px" }}
            >
              {MILESTONE_DEFINITIONS.map((def, index) => {
                let pillClass = styles.stepInactive;
                let lineClass = "";

                const isCompleted =
                  def.code === "CREATED" || completedMilestoneCodes.includes(def.code);

                if (isCompleted) {
                  pillClass = styles.stepCompleted; // Green
                  lineClass = styles.stepLineActive; // Green line
                } else if (index === firstUncompletedIndex) {
                  pillClass = styles.stepActive; // Blue (Current pending step)
                }

                const isLast = index === MILESTONE_DEFINITIONS.length - 1;

                return (
                  <div
                    key={def.code}
                    className={styles.stepContainer}
                    style={isLast ? { flex: "none" } : {}}
                  >
                    <div
                      className={`${styles.stepPill} ${pillClass}`}
                      style={def.icon ? { padding: "8px 40px" } : {}}
                    >
                      {def.icon ? def.icon : def.label}
                    </div>
                    {!isLast && <div className={`${styles.stepLine} ${lineClass}`} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabsContainer}>
        {tabs.map((tab) => (
          <button
            key={tab}
            className={`${styles.tabBtn} ${activeTab === tab ? styles.tabBtnActive : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {(activeTab === "Details" || (activeTab === "Family Tree" && !canReadFamilyTree)) && (
        <div className={styles.tabContent}>
          {/* Information Accordion */}
          <Accordion title="Information">
            <div className={styles.grid2Col}>
              {renderRow(
                "Booking ID",
                booking.bookingReference || booking.bookingId || booking._id,
              )}
              {renderRow(
                "Description",
                booking.cartSnapshot?.name || booking.services?.[0]?.name || "-",
              )}
              {renderRow("Booking Channel", booking.channel || "-")}
              {renderRow(
                "Customer Name",
                <span
                  style={{ color: "#1089cb", cursor: "pointer", textDecoration: "underline" }}
                  onClick={() => {
                    if (userId) {
                      navigate(`/users/${userId}`);
                    }
                  }}
                >
                  {booking.customerDetails?.name ||
                    booking.user?.name ||
                    booking.user?.fullName ||
                    booking.userId?.fullName ||
                    "-"}
                </span>,
              )}
              {renderRow("Booking Status", booking.status || "-")}
              {renderRow("Coordinator Name", <CoordinatorLink booking={booking} />)}
              {renderRow(
                "Booking Date Time",
                booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString() : "-",
              )}
              {renderRow("Employee Name", booking.employee?.name || booking.agent?.name || "-")}
            </div>
          </Accordion>

          {/* Payment Detail Accordion */}
          <Accordion title="Payment Detail">
            <div className={styles.grid2Col}>
              {renderRow(
                "Amount Paid",
                formatMoney(booking.payment?.amountPaid, booking.payment?.currency),
              )}
              {renderRow("Transaction ID", booking.payment?.providerPaymentId || "-")}
              {renderRow("Payment Status", booking.payment?.status || "-")}
            </div>
          </Accordion>

          <Accordion title="System Information">
            <div className={styles.grid2Col}>
              {renderRow("Created At", formatDate(booking.createdAt))}
              {renderRow("Updated At", formatDate(booking.updatedAt))}
              {renderRow("Owner", booking.userId?.fullName || booking.customerDetails?.name)}
              {renderRow("Notes", booking.notes)}
            </div>
          </Accordion>

          {/* Execution & Completion Status Accordion */}
          {booking.execution && (
            <Accordion title="Execution & Completion Status">
              <div className={styles.sectionBody}>
                <div className={styles.grid2Col} style={{ marginBottom: "16px" }}>
                  {renderRow("Stage", booking.execution.stage)}
                  {renderRow("Progress", `${booking.execution.progressPercentage ?? 0}%`)}
                  {renderRow(
                    "Started At",
                    booking.execution.startedAt
                      ? new Date(booking.execution.startedAt).toLocaleString()
                      : "-",
                  )}
                  {renderRow(
                    "Finished At",
                    booking.execution.finishedAt
                      ? new Date(booking.execution.finishedAt).toLocaleString()
                      : "-",
                  )}
                  {renderRow("OTP Status", booking.execution.otpVerification?.status || "-")}
                  {renderRow(
                    "OTP Verified At",
                    booking.execution.otpVerification?.verifiedAt
                      ? new Date(booking.execution.otpVerification.verifiedAt).toLocaleString()
                      : "-",
                  )}
                  {renderRow("Completion Notes", booking.execution.completion?.notes || "-")}
                </div>

                {/* Service-wise Status */}
                {(() => {
                  const serviceExecutions = booking?.execution?.serviceExecutions || [];
                  const allSelectedServices = (booking?.entries || []).flatMap((entry) =>
                    entry.entryType === "SERVICE"
                      ? [entry.serviceConfiguration].filter(Boolean)
                      : [
                          ...(entry?.packageConfiguration?.selectedServices || []),
                          ...(entry?.packageConfiguration?.addonServices || []),
                        ],
                  );
                  if (serviceExecutions.length === 0) return null;
                  return (
                    <div style={{ marginBottom: "20px" }}>
                      <h4
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          color: "#334155",
                          marginBottom: "12px",
                        }}
                      >
                        Service-wise Status
                      </h4>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
                        {serviceExecutions.map((exec, idx) => {
                          const serviceIdStr = exec.serviceId?.$oid || exec.serviceId;
                          const serviceInfo = allSelectedServices.find(
                            (s) => (s.serviceId?.$oid || s.serviceId) === serviceIdStr,
                          );
                          const name = serviceInfo?.serviceSnapshot?.name || `Service ${idx + 1}`;
                          const thumb = serviceInfo?.serviceSnapshot?.thumbnailImage;
                          const isCompleted = exec.status === "COMPLETED";
                          const startedAt = exec.startedAt?.$date || exec.startedAt;
                          const completedAt = exec.completedAt?.$date || exec.completedAt;
                          return (
                            <div
                              key={exec.executionId || idx}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                background: isCompleted ? "#f0fdf4" : "#fff7ed",
                                border: `1px solid ${isCompleted ? "#bbf7d0" : "#fed7aa"}`,
                                borderRadius: "10px",
                                padding: "10px 14px",
                                minWidth: "220px",
                                flex: "1",
                                maxWidth: "320px",
                              }}
                            >
                              {thumb && (
                                <img
                                  src={thumb}
                                  alt={name}
                                  style={{
                                    width: "38px",
                                    height: "38px",
                                    borderRadius: "8px",
                                    objectFit: "cover",
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <div style={{ flex: 1, overflow: "hidden" }}>
                                <div
                                  style={{
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    color: "#1e293b",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                  }}
                                >
                                  {name}
                                </div>
                                {startedAt && (
                                  <div
                                    style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}
                                  >
                                    Started: {new Date(startedAt).toLocaleTimeString()}
                                  </div>
                                )}
                                {completedAt && isCompleted && (
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    Completed: {new Date(completedAt).toLocaleTimeString()}
                                  </div>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: isCompleted ? "#16a34a" : "#ea580c",
                                  background: isCompleted ? "#dcfce7" : "#ffedd5",
                                  padding: "3px 8px",
                                  borderRadius: "20px",
                                  flexShrink: 0,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.3px",
                                }}
                              >
                                {exec.status || "PENDING"}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <h4
                  style={{
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "#334155",
                    marginBottom: "12px",
                  }}
                >
                  Milestones
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {booking.execution.milestones?.map((milestone, index) => (
                    <div
                      key={index}
                      style={{
                        padding: "12px",
                        background: "#f8fafc",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: "4px",
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: "14px", color: "#0F88CA" }}>
                          {milestone.code.replace(/_/g, " ")}
                        </span>
                        <span style={{ fontSize: "12px", color: "#64748b" }}>
                          {new Date(milestone.completedAt).toLocaleString()}
                        </span>
                      </div>
                      {milestone.notes && (
                        <div style={{ fontSize: "13px", color: "#475569", marginTop: "4px" }}>
                          {milestone.notes}
                        </div>
                      )}
                    </div>
                  ))}
                  {(!booking.execution.milestones || booking.execution.milestones.length === 0) && (
                    <span style={{ fontSize: "13px", color: "#64748b" }}>
                      No milestones recorded.
                    </span>
                  )}
                </div>
              </div>
            </Accordion>
          )}
        </div>
      )}

      {activeTab === "Media & Gallery" &&
        (() => {
          // Images from execution completion proofUrls
          const proofUrls = booking?.execution?.completion?.proofUrls || [];
          const allImages = proofUrls.filter(Boolean);

          return (
            <div className={styles.tabContent}>
              <div className={styles.relatedTableSection}>
                <div className={styles.relatedTableHeader}>
                  <div className={styles.relatedTableTitle}>
                    Media & Gallery ({allImages.length})
                  </div>
                </div>

                {allImages.length === 0 ? (
                  <div className={styles.emptyState}>No media uploaded yet for this booking.</div>
                ) : (
                  <div className={styles.mediaGrid}>
                    {allImages.map((imgUrl, index) => (
                      <div
                        key={index}
                        style={{
                          borderRadius: "10px",
                          overflow: "hidden",
                          border: "1px solid #e2e8f0",
                          background: "#f8fafc",
                          cursor: "pointer",
                          boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                        }}
                        onClick={() => window.open(imgUrl, "_blank", "noopener,noreferrer")}
                      >
                        <img
                          src={imgUrl}
                          alt={`Media ${index + 1}`}
                          style={{
                            width: "100%",
                            height: "160px",
                            objectFit: "cover",
                            display: "block",
                          }}
                          onError={(e) => {
                            e.target.style.display = "none";
                            e.target.parentElement.innerHTML = `<div style="height:160px;display:flex;align-items:center;justify-content:center;color:#94a3b8;fontSize:12px">Image unavailable</div>`;
                          }}
                        />
                        <div style={{ padding: "8px 10px", fontSize: "11px", color: "#64748b" }}>
                          Photo {index + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      {canReadFamilyTree && activeTab === "Family Tree" && (
        <div className={styles.tabContent}>
          {isOwnerLoading ? (
            <Loader text="Loading booking customer..." />
          ) : isOwnerError ? (
            <div className={styles.emptyState} role="alert">
              Unable to verify the booking customer.{" "}
              <button type="button" onClick={() => refetchOwner()}>
                Retry
              </button>
            </div>
          ) : userId ? (
            <FamilyTreeDetail key={userId} ownerId={userId} embedded />
          ) : (
            <div className={styles.emptyState}>
              No verified customer account is linked to this booking.
            </div>
          )}
        </div>
      )}

      {activeTab === "Assignment & lifecycle" && (
        <div className={styles.tabContent}>
          <BookingLifecycle
            key={id}
            booking={booking}
            supplement={{ ...supplement, isFetching: supplement.isFetching || detail.isFetching }}
            refresh={refresh}
          />
        </div>
      )}
      {activeTab === "Review & resolution" && (
        <div className={styles.tabContent}>
          <div className={ops.page}>
            <BookingActionPanel
              key={id}
              booking={booking}
              supplement={{ ...supplement, isFetching: supplement.isFetching || detail.isFetching }}
              refresh={refresh}
              isReview
            />
          </div>
        </div>
      )}
      {activeTab === "Invoice" && (
        <div className={styles.tabContent}>
          <BookingInvoice booking={booking} />
        </div>
      )}
      {activeTab === "Payment Distribution" && (
        <PaymentDistribution booking={booking} renderRow={renderRow} />
      )}
    </div>
  );
};

const BookingDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const tabMap = {
    payment: "Payment Distribution",
    review: "Review & resolution",
    lifecycle: "Assignment & lifecycle",
    invoice: "Invoice",
  };
  const initialTab = tabMap[searchParams.get("tab")] || "Details";

  return <BookingDetailContent key={`${id}:${initialTab}`} id={id} initialTab={initialTab} />;
};

export default BookingDetail;
