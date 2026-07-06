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
  // We'll mock the pill states:
  const isConfirmed = booking.status === "CONFIRMED" || booking.status === "COMPLETED" || booking.status === "PAID";
  const isCompleted = booking.status === "COMPLETED";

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

        {/* Progress Bar */}
        <div className={styles.progressWrapper}>
          <div className={styles.progressSteps}>
            {/* Step 1: Tick (Created/Confirmed) */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${styles.stepCompleted}`}>
                <Check size={16} />
              </div>
              <div className={`${styles.stepLine} ${isConfirmed ? styles.stepLineActive : ""}`} />
            </div>

            {/* Step 2: Arrival Confirmed (or Pending/Confirmed) */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${isConfirmed ? styles.stepActive : styles.stepInactive}`}>
                {isConfirmed ? "Confirmed" : "Pending"}
              </div>
              <div className={styles.stepLine} />
            </div>

            {/* Step 3: Service Initiated */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${styles.stepInactive}`}>
                Service Initiated
              </div>
              <div className={styles.stepLine} />
            </div>

            {/* Step 4: In-Progress */}
            <div className={styles.stepContainer}>
              <div className={`${styles.stepPill} ${styles.stepInactive}`}>
                In-Progress
              </div>
              <div className={styles.stepLine} />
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
              {renderRow("Booking Status", booking.status)}
              {renderRow("Description", booking.cartSnapshot?.name)}
              {renderRow("Coordinator Name", booking.bookedBy || "Coordinator")}
              {renderRow("Booking Channel", "-")}
              {renderRow("Booking Date Time", booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString() : "-")}
              {renderRow("Customer Name", booking.customerDetails?.name)}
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

      {activeTab !== "Details" && (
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
