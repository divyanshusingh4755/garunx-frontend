import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { getUserById } from "../../../../services/userServices";
import FamilyTreeTabState from "./FamilyTreeTabState";
import { formatDate, formatStatus } from "../../Research/researchUtils";
import styles from "../../../Service/serviceDetail.module.css";
import commonStyles from "../../../../styles/manageLayout.module.css";

const DetailField = ({ label, value }) => (
    <div className={styles.detailRow}>
        <label className={styles.fieldLabel}>
            {label}
        </label>

        <div className={styles.descriptionValue}>
            {value ?? "—"}
        </div>
    </div>
);

const FamilyTreeOwner = ({ treeOwnerId }) => {
    const query = useQuery({
        queryKey: ["familyTreeOwner", treeOwnerId],
        queryFn: () => getUserById(treeOwnerId),
        enabled: Boolean(treeOwnerId),
        retry: false,
    });

    const owner = query.data?.data || query.data;

    return (
        <FamilyTreeTabState
            query={query}
            loadingText="Loading Owner Details..."
        >
            <div className={commonStyles.actions}>
                <button
                    type="button"
                    className={commonStyles.secondaryBtn}
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                >
                    <RefreshCw
                        size={16}
                        className={query.isFetching ? commonStyles.spin : ""}
                    />

                    Refresh
                </button>
            </div>

            <h3>Personal Information</h3>

            <div className={styles.topInfoRow}>
                <DetailField label="FULL NAME" value={owner?.fullName} />
                <DetailField label="EMAIL" value={owner?.email} />
                <DetailField label="PHONE NUMBER" value={owner?.phoneNumber} />
                <DetailField label="USER ID" value={owner?.userId} />
                <DetailField label="GENDER" value={formatStatus(owner?.gender)} />
                <DetailField label="ROLE" value={formatStatus(owner?.role)} />
                <DetailField label="ACCOUNT STATUS" value={typeof owner?.isActive === "boolean" ? owner.isActive ? "Active" : "Inactive" : "—"} />
                <DetailField label="REGISTERED ON" value={formatDate(owner?.createdAt)} />
                <DetailField label="TREE OWNER ID" value={treeOwnerId} />
            </div>

            <h3>Address Information</h3>

            <div className={styles.topInfoRow}>
                <DetailField label="STREET" value={owner?.address?.street} />
                <DetailField label="VILLAGE" value={owner?.address?.village} />
                <DetailField label="CITY" value={owner?.address?.city} />
                <DetailField label="STATE" value={owner?.address?.state} />
                <DetailField label="PIN CODE" value={owner?.address?.pincode} />
                <DetailField label="COUNTRY" value={owner?.address?.country} />
            </div>
        </FamilyTreeTabState>
    );
};

export default FamilyTreeOwner;
