import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { fetchLocationsByIds } from "../../../../services/locationServices";
import { getUserById } from "../../../../services/userServices";
import { usePermission } from "../../../../hooks/usePermission";
import FamilyTreeTabState from "./FamilyTreeTabState";
import { formatDate, formatStatus } from "../../Research/researchUtils";
import styles from "../../../Service/serviceDetail.module.css";
import commonStyles from "../../../../styles/manageLayout.module.css";
import ops from "../../../Booking/bookingOperations.module.css";

const DetailField = ({ label, value }) => (
  <div className={styles.detailRow}>
    <label className={styles.fieldLabel}>{label}</label>
    <div className={styles.descriptionValue}>{value === "" || value == null ? "—" : value}</div>
  </div>
);
const readable = (v) =>
  typeof v === "string" && v.trim() && !/^[a-f0-9]{24}$/i.test(v.trim()) ? v.trim() : null;
const locationText = (v) =>
  typeof v === "string"
    ? readable(v)
    : [
        ...new Set(
          [
            v?.name,
            v?.fullAddress,
            v?.city?.name || v?.city,
            v?.state?.name || v?.state,
            v?.pincode,
            v?.country,
          ]
            .map((x) => readable(x))
            .filter(Boolean),
        ),
      ].join(", ");
const state = (v, yes = "Yes", no = "No") => (typeof v === "boolean" ? (v ? yes : no) : "—");
const Group = ({ title, fields }) => (
  <section className={ops.card}>
    <h3>{title}</h3>
    <div className={styles.topInfoRow}>
      {fields.map(([label, value]) => (
        <DetailField key={label} label={label} value={value} />
      ))}
    </div>
  </section>
);

const FamilyTreeOwner = ({ treeOwnerId, selfMember }) => {
  const { canAccess } = usePermission();
  const allowed = canAccess("user.read");
  const query = useQuery({
    queryKey: ["familyTreeOwner", treeOwnerId],
    queryFn: () => getUserById(treeOwnerId),
    enabled: Boolean(treeOwnerId) && allowed,
    retry: false,
  });
  const owner = query.data?.data || query.data;
  const saved = Array.isArray(owner?.savedLocations) ? owner.savedLocations : [];
  const locationIds = [
    ...new Set(
      saved
        .map((v) => (typeof v === "string" ? v.trim() : v?.id || v?._id))
        .filter((v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v)),
    ),
  ];
  const locationQuery = useQuery({
    queryKey: ["familyTreeOwnerLocations", treeOwnerId, locationIds],
    queryFn: () => fetchLocationsByIds(locationIds),
    enabled: allowed && locationIds.length > 0,
    retry: false,
  });
  const locations = [
    ...new Set([...saved, ...(locationQuery.data || [])].map(locationText).filter(Boolean)),
  ];
  if (!allowed)
    return (
      <p className={ops.notice}>
        Customer read permission is required to view owner account details.
      </p>
    );
  const normalizePhone = (value) =>
    typeof value === "string" ? /^(?:\+91|91)?([6-9]\d{9})$/.exec(value.trim())?.[1] : undefined;
  const phone = normalizePhone(owner?.phoneNumber);
  const phoneVerified = owner?.phoneNumber
    ? Boolean(phone && normalizePhone(owner?.verifiedPhoneNumber) === phone)
    : undefined;
  return (
    <FamilyTreeTabState query={query} loadingText="Loading Owner Details...">
      <div className={ops.page}>
        <div className={commonStyles.actions}>
          <button
            type="button"
            className={commonStyles.secondaryBtn}
            disabled={query.isFetching}
            onClick={() => {
              query.refetch();
              if (locationIds.length) locationQuery.refetch();
            }}
          >
            <RefreshCw size={16} className={query.isFetching ? commonStyles.spin : ""} /> Refresh
          </button>
        </div>
        <Group
          title="Personal information"
          fields={[
            ["FULL NAME", owner?.fullName],
            ["EMAIL", owner?.email],
            ["PHONE NUMBER", owner?.phoneNumber],
            ["DATE OF BIRTH", formatDate(owner?.dob)],
            ["GENDER", formatStatus(owner?.gender)],
            ["CASTE", owner?.caste],
            ["GOTRA", owner?.gotra],
            ["USER REFERENCE", owner?.userReference],
            ["USER ID", owner?._id || treeOwnerId],
            ["ROLE", formatStatus(owner?.role)],
            [
              "PROFILE IMAGE",
              typeof owner?.profileImage === "string" &&
              /^https?:\/\//i.test(owner.profileImage) ? (
                <a href={owner.profileImage} target="_blank" rel="noopener noreferrer">
                  View image
                </a>
              ) : (
                "—"
              ),
            ],
          ]}
        />
        <Group
          title="Account information"
          fields={[
            ["ACCOUNT STATUS", state(owner?.isActive, "Active", "Inactive")],
            ["PROFILE COMPLETED", state(owner?.isComplete)],
            ["EMAIL VERIFIED", state(owner?.isEmailVerified)],
            ["PHONE VERIFIED", state(phoneVerified)],
            ["ACCOUNT OTP VERIFIED", state(owner?.isOtpVerified)],
            ["REGISTERED ON", formatDate(owner?.createdAt)],
            ["LAST UPDATED", formatDate(owner?.updatedAt)],
            ["REFERRAL CODE", owner?.referralCode],
            [
              "REFERRED BY",
              typeof owner?.referredBy === "string" ? owner.referredBy : owner?.referredBy?._id,
            ],
            ["TREE OWNER ID", treeOwnerId],
            ["DOCUMENT VERIFIED", state(owner?.isDocumentVerified)],
            ["BANK DOCUMENT VERIFIED", state(owner?.isBankDocumentVerified)],
          ]}
        />
        {locations.length > 0 && (
          <section className={ops.card}>
            <h3>Saved locations</h3>
            <p className={ops.sub}>Locations saved in the customer account.</p>
            <ul className={ops.list}>
              {locations.map((location) => (
                <li key={location}>{location}</li>
              ))}
            </ul>
          </section>
        )}
        <Group
          title="Ancestral address (Family Tree)"
          fields={[
            ["NATIVE VILLAGE", selfMember?.nativeVillage],
            ["DISTRICT", selfMember?.district],
            ["STATE", selfMember?.state],
            ["CASTE", selfMember?.caste],
            ["GOTRA", selfMember?.gotra],
            ["DESIGNATED PANDIT", selfMember?.designatedPandit],
          ]}
        />
      </div>
    </FamilyTreeTabState>
  );
};
export default FamilyTreeOwner;
