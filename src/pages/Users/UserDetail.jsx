import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getUserById } from "../../services/userServices";
import {
  ArrowLeft,
  Mail,
  Phone,
  Calendar,
  Shield,
  User,
  MapPin,
} from "lucide-react";
import styles from "./userDetail.module.css";

const UserDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const {
    data: apiResponse,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["user", id],
    queryFn: () => getUserById(id),
    enabled: !!id,
  });

  // Data mapping logic based on your structure
  const userData = apiResponse?.data || apiResponse;

  if (isLoading)
    return (
      <div className={styles.centerBox}>
        <div className={styles.loader}></div>
        <p>Fetching User Details...</p>
      </div>
    );

  if (isError)
    return (
      <div className={styles.centerBox}>
        <div className={styles.errorCard}>
          <p>❌ Error loading user data. Please try again.</p>
          <button onClick={() => navigate(-1)}>Go Back</button>
        </div>
      </div>
    );

  return (
    <div className={styles.container}>
      {/* Header Navigation */}
      <div className={styles.topNav}>
        <button className={styles.backBtn} onClick={() => navigate(-1)}>
          <ArrowLeft size={20} /> Back to Users List
        </button>
        <h2 className={styles.pageTitle}>User Profile Infograph</h2>
      </div>

      <div className={styles.profileGrid}>
        {/* Left Side: Main Identity Card */}
        <div className={styles.mainIdentityCard}>
          <div className={styles.avatarWrapper}>
            {userData?.profileImage ? (
              <img
                src={userData.profileImage}
                alt="Profile"
                className={styles.largeAvatar}
              />
            ) : (
              <div className={styles.defaultAvatar}>
                <User size={60} color="#4318FF" />
              </div>
            )}
            <span
              className={
                userData?.isActive ? styles.onlineDot : styles.offlineDot
              }
            ></span>
          </div>

          <div className={styles.basicInfo}>
            <h1>{userData?.fullName || "Guest User"}</h1>
            <p className={styles.roleTag}>{userData?.role || "USER"}</p>
            <div className={styles.badgeRow}>
              <span
                className={
                  userData?.isActive ? styles.activeBadge : styles.inactiveBadge
                }
              >
                {userData?.isActive ? "Verified" : "Pending"}
              </span>
              <span className={styles.idBadge}>ID: {id?.slice(-6)}</span>
            </div>
          </div>
        </div>

        {/* Right Side: Detailed Info Boxes */}
        <div className={styles.infoDetailsWrapper}>
          <div className={styles.sectionHeader}>
            <h3>Account Statistics & Details</h3>
          </div>

          <div className={styles.detailsGrid}>
            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <Phone size={18} />
              </div>
              <div>
                <p>Phone Number</p>
                <strong>{userData?.phoneNumber || "Not Provided"}</strong>
              </div>
            </div>

            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <Mail size={18} />
              </div>
              <div>
                <p>Email Address</p>
                <strong>{userData?.email || "Not Provided"}</strong>
              </div>
            </div>

            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <Shield size={18} />
              </div>
              <div>
                <p>Referral Code</p>
                <strong className={styles.highlightText}>
                  {userData?.referralCode || "N/A"}
                </strong>
              </div>
            </div>

            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <Calendar size={18} />
              </div>
              <div>
                <p>Member Since</p>
                <strong>
                  {userData?.createdAt?.$date
                    ? new Date(userData.createdAt.$date).toLocaleDateString(
                        "en-GB",
                      )
                    : userData?.createdAt
                      ? new Date(userData.createdAt).toLocaleDateString("en-GB")
                      : "N/A"}
                </strong>
              </div>
            </div>

            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <User size={18} />
              </div>
              <div>
                <p>Gender</p>
                <strong>{userData?.gender || "Not Specified"}</strong>
              </div>
            </div>

            <div className={styles.infoBox}>
              <div className={styles.iconCircle}>
                <MapPin size={18} />
              </div>
              <div>
                <p>Profile Status</p>
                <strong>
                  {userData?.isComplete ? "Complete" : "Incomplete"}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserDetail;
