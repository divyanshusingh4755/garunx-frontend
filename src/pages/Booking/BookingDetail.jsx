import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../../api/axiosInstance";
import BOOKING_ENDPOINTS from "../../api/endpoints/booking";
import { fetchFamilyTree } from "../../services/userServices";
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

const BookingDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("Details");

  const fetchBookingDetail = async (bookingId) => {
    try {
      const response = await axiosInstance.get(BOOKING_ENDPOINTS.GET_BOOKING_BY_ID(bookingId));
      return response.data?.data || response.data;
    } catch (error) {
       const response = await axiosInstance.get(`${BOOKING_ENDPOINTS.GET_ALL_BOOKINGS}?limit=1000`);
       const bookings = response.data?.data || response.data || [];
       const found = bookings.find((b) => b._id === bookingId);
       if (!found) throw new Error("Booking not found");
       return found;
    }
  };

  const { data: booking, isLoading, error } = useQuery({
    queryKey: ["booking", id],
    queryFn: () => fetchBookingDetail(id),
    enabled: !!id,
  });

  const fetchBookingExecution = async (bookingId) => {
    try {
      const response = await axiosInstance.get(BOOKING_ENDPOINTS.GET_BOOKING_EXECUTION(bookingId));
      return response.data?.data || response.data;
    } catch (error) {
      console.error("Failed to fetch execution status", error);
      return null;
    }
  };

  const { data: executionData } = useQuery({
    queryKey: ["bookingExecution", id],
    queryFn: () => fetchBookingExecution(id),
    enabled: !!id,
  });

  // API response does not include userId directly - extract from assignment fields
  const userId = 
    booking?.assignment?.assignedBy ||
    booking?.assignment?.requests?.[0]?.requestedBy ||
    booking?.customerDetails?.userId ||
    null;

  const { data: familyTreeResponse, isLoading: isFamilyLoading } = useQuery({
    queryKey: ["familyTree", userId],
    queryFn: () => fetchFamilyTree(userId),
    enabled: !!userId,
  });

  // API returns: { success, message, familyTree: { nodes, edges, rootMembers, totalMembers } }
  const familyTreeData = familyTreeResponse?.familyTree || familyTreeResponse?.data?.familyTree || null;
  const familyNodes = familyTreeData?.nodes || [];

  const getFamilyFields = () => {
    const fields = [];
    if (familyTreeData?.nodes && familyTreeData.nodes.length > 0) {
      familyTreeData.nodes.forEach(node => {
        const { relation, fullName, gender, lifeStatus, dob, nativeVillage, caste, gotra, tehsil } = node.data;
        const relLabel = relation ? relation.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()) : "Relation";
        
        if (fullName) fields.push({ label: relLabel, value: fullName });
        if (gender) fields.push({ label: `${relLabel} Gender`, value: gender });
        if (lifeStatus) fields.push({ label: `${relLabel} Status`, value: lifeStatus });
        if (dob) fields.push({ label: `${relLabel} DOB`, value: new Date(dob).toLocaleDateString() });
        if (nativeVillage) fields.push({ label: `${relLabel} Village`, value: nativeVillage });
        if (tehsil) fields.push({ label: `${relLabel} Tehsil`, value: tehsil });
        if (caste) fields.push({ label: `${relLabel} Caste`, value: caste });
        if (gotra) fields.push({ label: `${relLabel} Gotra`, value: gotra });
      });
    } else {
      fields.push({ label: "Father", value: "N/A" });
      fields.push({ label: "Grand Father", value: "N/A" });
      fields.push({ label: "Great Grand Father", value: "N/A" });
      fields.push({ label: "Gotra", value: booking?.customerDetails?.gotra || "N/A" });
      fields.push({ label: "Caste", value: booking?.customerDetails?.caste || "N/A" });
    }
    return fields;
  };

  const familyFields = getFamilyFields();
  const midPoint = Math.ceil(familyFields.length / 2);
  const col1Fields = familyFields.slice(0, midPoint);
  const col2Fields = familyFields.slice(midPoint);

  if (isLoading) return <Loader fullPage text="Loading Booking Details..." />;
  if (error) return <div className={styles.errorState}>Failed to load booking details</div>;
  if (!booking) return <div className={styles.errorState}>Booking not found</div>;

  // Render Information Row Helper
  const renderRow = (label, value, isLink = false) => (
    <div className={styles.infoRow}>
      <div className={styles.infoLabel}>{label}</div>
      <div className={styles.infoValue}>
        {isLink ? <span className={styles.infoLink}>{value || "-"}</span> : value || "-"}
      </div>
    </div>
  );

  // Tabs structure
  const tabs = ["Details", "Media & Gallery", "Family Tree", "Payment Distribution"];

  const MILESTONE_DEFINITIONS = [
    { code: "CREATED", label: "Booking Created", icon: <Check size={16} /> },
    { code: "COORDINATOR_ARRIVED", label: "Coordinator Arrived" },
    { code: "OTP_VERIFIED", label: "OTP Verified" },
    { code: "SERVICE_STARTED", label: "Service Started" },
    { code: "ALL_SERVICES_COMPLETED", label: "Services Completed" },
    { code: "FINAL_REPORT_GENERATED", label: "Final Report" }
  ];

  const completedMilestoneCodes = booking?.execution?.milestones?.map(m => m.code) || [];
  
  // Find the first milestone that is NOT completed
  let firstUncompletedIndex = MILESTONE_DEFINITIONS.length; // Default to all completed
  if (booking?.status !== "COMPLETED") {
    firstUncompletedIndex = MILESTONE_DEFINITIONS.findIndex(def => 
      def.code !== "CREATED" && !completedMilestoneCodes.includes(def.code)
    );
    if (firstUncompletedIndex === -1) firstUncompletedIndex = MILESTONE_DEFINITIONS.length;
  }

  return (
    <div className={styles.container}>
      
      {/* Top Header Card - Milestone Progress */}
      <div className={styles.headerCard}>
        <div className={styles.headerTop}>
          <div className={styles.bookingIdBadge}>
            <div style={{ backgroundColor: "#015F9D", padding: "4px", borderRadius: "4px", display: "flex" }}>
              <Check size={16} color="white" />
            </div>
            Booking ID : {booking.bookingReference || booking._id}
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <button className={styles.editBtn}>
              <Edit size={16} /> Edit
            </button>
            <button className={styles.markCompleteBtn} style={{ marginLeft: 0 }}>
              Mark Complete
            </button>
          </div>
        </div>

        <div className={styles.progressWrapper}>
          <div style={{ flex: 1, overflowX: 'auto', paddingBottom: '10px' }}>
            <div className={styles.progressSteps} style={{ minWidth: 'max-content', paddingRight: '20px' }}>
              {MILESTONE_DEFINITIONS.map((def, index) => {
                let pillClass = styles.stepInactive;
                let lineClass = "";

                const isCompleted = def.code === "CREATED" || completedMilestoneCodes.includes(def.code) || booking?.status === "COMPLETED";

                if (isCompleted) {
                  pillClass = styles.stepCompleted; // Green
                  lineClass = styles.stepLineActive; // Green line
                } else if (index === firstUncompletedIndex) {
                  pillClass = styles.stepActive; // Blue (Current pending step)
                }

                const isLast = index === MILESTONE_DEFINITIONS.length - 1;

                return (
                  <div key={def.code} className={styles.stepContainer} style={isLast ? { flex: 'none' } : {}}>
                    <div className={`${styles.stepPill} ${pillClass}`} style={def.icon ? { padding: '8px 40px' } : {}}>
                      {def.icon ? def.icon : def.label}
                    </div>
                    {!isLast && (
                      <div className={`${styles.stepLine} ${lineClass}`} />
                    )}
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
      {activeTab === "Details" && (
        <div className={styles.tabContent}>
          
          {/* Information Accordion */}
          <Accordion title="Information">
            <div className={styles.grid2Col}>
              {renderRow("Booking ID", booking.bookingReference || booking._id)}
              {renderRow("Description", booking.cartSnapshot?.name || booking.services?.[0]?.name || "-")}
              {renderRow("Booking Channel", booking.channel || "Web")}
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
                  {booking.customerDetails?.name || booking.user?.name || booking.user?.fullName || booking.userId?.fullName || "-"}
                </span>
              )}
              {renderRow("Booking Status", booking.status || "-")}
              {renderRow("Coordinator Name", booking.coordinatorDetails?.name || booking.coordinator?.name || "-")}
              {renderRow("Booking Date Time", booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString() : "-")}
              {renderRow("Employee Name", booking.employee?.name || booking.agent?.name || "-")}
            </div>
          </Accordion>

          {/* Ratings & Feedback Accordion */}
          <Accordion title="Ratings & Feedback" defaultOpen={false}>
            <div className={styles.grid2Col}>
              {renderRow("Customer Rating", "-")}
              {renderRow("Employee Rating", "-")}
              {renderRow("Customer Comment", "-")}
              {renderRow("Employee Comment", "-")}
            </div>
          </Accordion>

          {/* Payment Detail Accordion */}
          <Accordion title="Payment Detail">
            <div className={styles.grid2Col}>
              {renderRow("Amount Paid", `₹${booking.payment?.amountPaid || booking.pricing?.grandTotal || 0}`)}
              {renderRow("Transaction ID", booking.payment?.providerPaymentId || "-")}
              {renderRow("Payment Status", booking.payment?.status || "-")}
            </div>
          </Accordion>

          {/* System Information Accordion */}
          <Accordion title="System Information">
            <div className={styles.grid2Col}>
              {renderRow("Owner", booking.customerDetails?.name || "Kamal Sharma", true)}
              {renderRow("Last Modified By", booking.customerDetails?.name ? `${booking.customerDetails.name} ${new Date().toLocaleString()}` : "Kamal Sharma", true)}
              {renderRow("Created By", booking.customerDetails?.name || "Kamal Sharma", true)}
            </div>
          </Accordion>

          {/* Execution & Tracking Updates Accordion */}
          {executionData && (
            <Accordion title="Booking Tracking Updates">
              <div style={{ padding: '10px 0' }}>
                {executionData.updates && executionData.updates.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {executionData.updates.map((update, idx) => (
                      <div key={idx} style={{ padding: '10px', background: '#f8fafc', borderRadius: '8px', borderLeft: '4px solid #015F9D' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                          <strong>{update.status || "Status Updated"}</strong>
                          <span style={{ fontSize: '12px', color: '#64748b' }}>
                            {update.timestamp ? new Date(update.timestamp).toLocaleString() : "-"}
                          </span>
                        </div>
                        {update.notes && <p style={{ margin: 0, fontSize: '14px', color: '#334155' }}>{update.notes}</p>}
                        {update.location && <p style={{ margin: 0, fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Location: {update.location}</p>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#64748B' }}>
                    <p>Current Stage: {executionData.stage || booking?.execution?.stage || "N/A"}</p>
                    <p>No tracking updates available yet.</p>
                  </div>
                )}
              </div>
            </Accordion>
          )}

          {/* Execution & Completion Status Accordion */}
          {booking.execution && (
            <Accordion title="Execution & Completion Status">
              <div style={{ padding: '10px 0' }}>
                <div className={styles.grid2Col} style={{ marginBottom: '24px' }}>
                  {renderRow("Stage", booking.execution.stage)}
                  {renderRow("Progress", `${booking.execution.progressPercentage || 0}%`)}
                  {renderRow("Started At", booking.execution.startedAt ? new Date(booking.execution.startedAt).toLocaleString() : "-")}
                  {renderRow("Finished At", booking.execution.finishedAt ? new Date(booking.execution.finishedAt).toLocaleString() : "-")}
                  {renderRow("OTP Status", booking.execution.otpVerification?.status || "-")}
                  {renderRow("OTP Verified At", booking.execution.otpVerification?.verifiedAt ? new Date(booking.execution.otpVerification.verifiedAt).toLocaleString() : "-")}
                  {renderRow("Completion Notes", booking.execution.completion?.notes || "-")}
                </div>
                
                {/* Service-wise Status */}
                {(() => {
                  const serviceExecutions = booking?.execution?.serviceExecutions || [];
                  const allSelectedServices = (booking?.entries || []).flatMap(
                    entry => entry?.packageConfiguration?.selectedServices || []
                  );
                  if (serviceExecutions.length === 0) return null;
                  return (
                    <div style={{ marginBottom: '20px' }}>
                      <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#334155', marginBottom: '12px' }}>Service-wise Status</h4>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                        {serviceExecutions.map((exec, idx) => {
                          const serviceIdStr = exec.serviceId?.$oid || exec.serviceId;
                          const serviceInfo = allSelectedServices.find(s =>
                            (s.serviceId?.$oid || s.serviceId) === serviceIdStr
                          );
                          const name = serviceInfo?.serviceSnapshot?.name || `Service ${idx + 1}`;
                          const thumb = serviceInfo?.serviceSnapshot?.thumbnailImage;
                          const isCompleted = exec.status === "COMPLETED";
                          const startedAt = exec.startedAt?.$date || exec.startedAt;
                          const completedAt = exec.completedAt?.$date || exec.completedAt;
                          return (
                            <div key={exec.executionId || idx} style={{
                              display: 'flex', alignItems: 'center', gap: '10px',
                              background: isCompleted ? '#f0fdf4' : '#fff7ed',
                              border: `1px solid ${isCompleted ? '#bbf7d0' : '#fed7aa'}`,
                              borderRadius: '10px', padding: '10px 14px',
                              minWidth: '220px', flex: '1', maxWidth: '320px',
                            }}>
                              {thumb && <img src={thumb} alt={name} style={{ width: '38px', height: '38px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />}
                              <div style={{ flex: 1, overflow: 'hidden' }}>
                                <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
                                {startedAt && <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>Started: {new Date(startedAt).toLocaleTimeString()}</div>}
                                {completedAt && isCompleted && <div style={{ fontSize: '11px', color: '#64748b' }}>Completed: {new Date(completedAt).toLocaleTimeString()}</div>}
                              </div>
                              <div style={{
                                fontSize: '11px', fontWeight: 700,
                                color: isCompleted ? '#16a34a' : '#ea580c',
                                background: isCompleted ? '#dcfce7' : '#ffedd5',
                                padding: '3px 8px', borderRadius: '20px',
                                flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.3px'
                              }}>{exec.status || 'PENDING'}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#334155', marginBottom: '12px' }}>Milestones</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {booking.execution.milestones?.map((milestone, index) => (
                    <div key={index} style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 600, fontSize: '14px', color: '#0F88CA' }}>{milestone.code.replace(/_/g, ' ')}</span>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>{new Date(milestone.completedAt).toLocaleString()}</span>
                      </div>
                      {milestone.notes && <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>{milestone.notes}</div>}
                    </div>
                  ))}
                  {(!booking.execution.milestones || booking.execution.milestones.length === 0) && (
                    <span style={{fontSize: '13px', color: '#64748b'}}>No milestones recorded.</span>
                  )}
                </div>
              </div>
            </Accordion>
          )}

        </div>
      )}

      {activeTab === "Media & Gallery" && (() => {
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
                <div style={{
                  padding: "48px 24px",
                  textAlign: "center",
                  color: "#94a3b8",
                  fontSize: "14px",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  border: "1px dashed #e2e8f0"
                }}>
                  No media uploaded yet for this booking.
                </div>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                  gap: "16px",
                  padding: "16px 0"
                }}>
                  {allImages.map((imgUrl, index) => (
                    <div
                      key={index}
                      style={{
                        borderRadius: "10px",
                        overflow: "hidden",
                        border: "1px solid #e2e8f0",
                        background: "#f8fafc",
                        cursor: "pointer",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.06)"
                      }}
                      onClick={() => window.open(imgUrl, "_blank")}
                    >
                      <img
                        src={imgUrl}
                        alt={`Media ${index + 1}`}
                        style={{
                          width: "100%",
                          height: "160px",
                          objectFit: "cover",
                          display: "block"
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

      {activeTab === "Related Records" && (
        <div className={styles.tabContent}>
          <div className={styles.quickLinksSection}>
             <div className={styles.quickLinksTitle}>Related List Quick Links <span style={{color: '#94A3B8', fontSize: '12px'}}>ⓘ</span></div>
             <div className={styles.quickLinksGrid}>
                <span className={styles.quickLinkItem}>Customers (5)</span>
                <span className={styles.quickLinkItem}>Employee (5)</span>
                <span className={styles.quickLinkItem}>Packages (5)</span>
                <span className={styles.quickLinkItem}>Booking Payments (0)</span>
                <span className={styles.quickLinkItem}>Media Attachments (5)</span>
                <span className={styles.quickLinkItem}>Media Gallery (5)</span>
                <span className={styles.quickLinkItem}>Package Items (1)</span>
             </div>
          </div>
          
          <div className={styles.relatedTableSection}>
            <div className={styles.relatedTableHeader}>
              <div className={styles.relatedTableTitle}>Customers (5)</div>
              <button className={styles.newBtn}>New</button>
            </div>
            <table className={styles.relatedTable}>
              <thead>
                <tr>
                  <th>Customer Id</th>
                  <th>First Name</th>
                  <th>Created By</th>
                </tr>
              </thead>
              <tbody>
                {[1,2,3,4].map(i => (
                  <tr key={i}>
                    <td><a href="#" className={styles.infoLink}>C-00{i}</a></td>
                    <td>Mushad</td>
                    <td><a href="#" className={styles.infoLink}>Kamal Sharma</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a href="#" className={styles.viewAllLink}>View All</a>
          </div>

          <div className={styles.relatedTableSection}>
            <div className={styles.relatedTableHeader}>
              <div className={styles.relatedTableTitle}>Employee (5)</div>
              <button className={styles.newBtn}>New</button>
            </div>
            <table className={styles.relatedTable}>
              <thead>
                <tr>
                  <th>Employee Id</th>
                  <th>Employee Name</th>
                  <th>Employee Type</th>
                  <th>First Name</th>
                </tr>
              </thead>
              <tbody>
                {[1,2,3,4].map(i => (
                  <tr key={i}>
                    <td><a href="#" className={styles.infoLink}>ED-00{i}</a></td>
                    <td>Mushad</td>
                    <td>Permanent</td>
                    <td>Saniya</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a href="#" className={styles.viewAllLink}>View All</a>
          </div>
          
        </div>
      )}

      {activeTab === "Family Tree" && (
        <div className={styles.tabContent}>
          <div className={styles.accordion}>
            <div className={styles.accordionHeader} style={{ cursor: 'default' }}>
              <h3 className={styles.accordionTitle}>
                Family Tree Information
                {familyTreeData?.totalMembers !== undefined && (
                  <span style={{ fontSize: '13px', fontWeight: 400, color: '#64748b', marginLeft: '8px' }}>
                    ({familyTreeData.totalMembers} member{familyTreeData.totalMembers !== 1 ? 's' : ''})
                  </span>
                )}
              </h3>
            </div>
            <div className={styles.accordionContent}>
              {!userId ? (
                <div style={{ color: '#64748B', textAlign: 'center', padding: '20px' }}>
                  No User ID associated with this booking.
                </div>
              ) : isFamilyLoading ? (
                <div style={{ color: '#64748B', textAlign: 'center', padding: '20px' }}>
                  Loading family tree...
                </div>
              ) : familyNodes.length === 0 ? (
                <div style={{ color: '#64748B', textAlign: 'center', padding: '20px' }}>
                  No family members found for this user.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                  {familyNodes.map((node, idx) => {
                    const d = node.data || {};
                    const relation = d.relation ? d.relation.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : 'Member';
                    // Clean name - remove trailing number suffixes (e.g. test data like "Member 1787742731595")
                    const cleanName = (d.fullName || 'Unknown').replace(/\s+\d{8,}$/, '').trim();
                    return (
                      <div key={node.id || idx} style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '16px',
                        minWidth: '200px',
                        flex: '1',
                        maxWidth: '280px',
                      }}>
                        {/* Avatar */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                          {d.profileImage ? (
                            <img src={d.profileImage} alt={cleanName} style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', color: '#94a3b8' }}>
                              {cleanName?.charAt(0) || '?'}
                            </div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{cleanName}</div>
                            <div style={{ fontSize: '11px', color: '#0F88CA', fontWeight: 500 }}>{relation}</div>
                          </div>
                        </div>
                        {/* Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {d.gender && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>Gender</span>
                              <span style={{ color: '#334155', fontWeight: 500 }}>{d.gender}</span>
                            </div>
                          )}
                          {d.lifeStatus && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>Status</span>
                              <span style={{
                                color: d.lifeStatus === 'ALIVE' ? '#16a34a' : '#dc2626',
                                fontWeight: 500
                              }}>{d.lifeStatus}</span>
                            </div>
                          )}
                          {d.dob && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>DOB</span>
                              <span style={{ color: '#334155', fontWeight: 500 }}>{new Date(d.dob).toLocaleDateString()}</span>
                            </div>
                          )}
                          {d.gotra && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>Gotra</span>
                              <span style={{ color: '#334155', fontWeight: 500 }}>{d.gotra}</span>
                            </div>
                          )}
                          {d.caste && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>Caste</span>
                              <span style={{ color: '#334155', fontWeight: 500 }}>{d.caste}</span>
                            </div>
                          )}
                          {d.nativeVillage && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                              <span style={{ color: '#64748b' }}>Village</span>
                              <span style={{ color: '#334155', fontWeight: 500 }}>{d.nativeVillage}</span>
                            </div>
                          )}
                          {d.notes && (
                            <div style={{ marginTop: '6px', fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
                              {d.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab !== "Details" && activeTab !== "Media & Gallery" && activeTab !== "Family Tree" && activeTab !== "Related Records" && (
        <div className={styles.accordion}>
          <div className={styles.accordionContent} style={{ textAlign: "center", color: "#64748B", padding: "40px" }}>
            This section is currently under development.
          </div>
        </div>
      )}

    </div>
  );
};

export default BookingDetail;
