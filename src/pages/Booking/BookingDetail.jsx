import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../../api/axiosInstance";
import BOOKING_ENDPOINTS from "../../api/endpoints/booking";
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
  const tabs = ["Details", "Media & Gallery", "Family Tree", "Payment Distribution", "Related Records"];

  // Determine progress status visually (As requested: show pending/confirm based on existing statuses)
  const execStatus = executionData?.status || executionData?.executionStatus || booking.status;
  
  const isConfirmed = true; // Typically step 1 is always completed if we have a booking
  const isArrivalConfirmed = execStatus === "ARRIVAL_CONFIRMED" || execStatus === "SERVICE_INITIATED" || execStatus === "IN_PROGRESS" || execStatus === "COMPLETED" || booking.status === "CONFIRMED";
  const isServiceInitiated = execStatus === "SERVICE_INITIATED" || execStatus === "IN_PROGRESS" || execStatus === "COMPLETED";
  const isInProgress = execStatus === "IN_PROGRESS" || execStatus === "COMPLETED";
  const isCompleted = execStatus === "COMPLETED" || booking.status === "COMPLETED";

  return (
    <div className={styles.container}>
      
      {/* Top Header Card */}
      <div className={styles.headerCard}>
        <div className={styles.headerTop}>
          <div className={styles.bookingIdBadge}>
            <div style={{ backgroundColor: "#015F9D", padding: "4px", borderRadius: "4px", display: "flex" }}>
              <Check size={16} color="white" />
            </div>
            Booking ID : {booking.bookingReference || booking._id}
          </div>
          <button className={styles.editBtn}>
            <Edit size={16} /> Edit
          </button>
        </div>

        <div className={styles.progressWrapper}>
          <div className={styles.progressSteps}>
            {/* Step 1: Tick (Created/Confirmed) */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${styles.stepCompleted}`} style={{padding: '8px 40px'}}>
                <Check size={16} />
              </div>
              <div className={`${styles.stepLine} ${isConfirmed ? styles.stepLineActive : ""}`} />
            </div>

            {/* Step 2: Arrival Confirmed */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${isArrivalConfirmed ? styles.stepActive : styles.stepInactive}`}>
                Arrival Confirmed
              </div>
              <div className={`${styles.stepLine} ${isServiceInitiated ? styles.stepLineActive : ""}`} />
            </div>

            {/* Step 3: Service Initiated */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${isServiceInitiated ? styles.stepActive : styles.stepInactive}`}>
                Service Initiated
              </div>
              <div className={`${styles.stepLine} ${isInProgress ? styles.stepLineActive : ""}`} />
            </div>

            {/* Step 4: In-Progress */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${isInProgress ? styles.stepActive : styles.stepInactive}`}>
                In-Progress
              </div>
              <div className={`${styles.stepLine} ${isCompleted ? styles.stepLineActive : ""}`} />
            </div>

            {/* Step 5: Completed */}
            <div className={styles.stepContainer} style={{ flex: 'none' }}>
              <div className={`${styles.stepPill} ${isCompleted ? styles.stepCompleted : styles.stepInactive}`}>
                Completed
              </div>
            </div>
          </div>
          
          <button className={styles.markCompleteBtn}>
            Mark Complete
          </button>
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
              {renderRow("Description", booking.cartSnapshot?.name || "Rihan Sharma")}
              {renderRow("Booking Channel", booking.channel || "Web")}
              {renderRow("Customer Name", booking.customerDetails?.name || "Rihan Sharma")}
              {renderRow("Booking Status", "Arrival Confirmed")}
              {renderRow("Coordinator Name", booking.coordinatorDetails?.name || booking.coordinator?.name || "Rihan Sharma")}
              {renderRow("Booking Date Time", booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString() : "-")}
              {renderRow("Employee Name", "-")}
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

        </div>
      )}

      {activeTab === "Media & Gallery" && (
        <div className={styles.tabContent}>
          
          <div className={styles.relatedTableSection}>
            <div className={styles.relatedTableHeader}>
              <div className={styles.relatedTableTitle}>Media Attachments (4)</div>
              <button className={styles.newBtn}>New</button>
            </div>
            <table className={styles.relatedTable}>
              <tbody>
                <tr>
                  <td>
                    <div><a href="#" className={styles.infoLink}>MA-0001</a></div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Media type: JPG</div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Uploaded by: test</div>
                  </td>
                  <td>
                    <div><a href="#" className={styles.infoLink}>MA-0002</a></div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Media type: JPG</div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Uploaded by: test</div>
                  </td>
                  <td>
                    <div><a href="#" className={styles.infoLink}>MA-0003</a></div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Media type: JPG</div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Uploaded by: test</div>
                  </td>
                </tr>
              </tbody>
            </table>
            <a href="#" className={styles.viewAllLink}>View All</a>
          </div>

          <div className={styles.relatedTableSection}>
            <div className={styles.relatedTableHeader}>
              <div className={styles.relatedTableTitle}>Media Gallery (1)</div>
              <button className={styles.newBtn}>New</button>
            </div>
            <table className={styles.relatedTable}>
              <tbody>
                <tr>
                  <td>
                    <div><a href="#" className={styles.infoLink}>MA-0001</a></div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Media type: JPG</div>
                    <div style={{fontSize: '12px', color: '#64748B'}}>Uploaded by: test</div>
                  </td>
                </tr>
              </tbody>
            </table>
            <a href="#" className={styles.viewAllLink}>View All</a>
          </div>

        </div>
      )}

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

      {activeTab !== "Details" && activeTab !== "Media & Gallery" && activeTab !== "Related Records" && (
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
