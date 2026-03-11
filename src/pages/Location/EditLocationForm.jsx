import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchLocations,
  updateLocation,
} from "../../services/locationServices";
import { MapPin, Pencil, Loader2, Check, X } from "lucide-react";
import { toast } from "react-hot-toast";
import styles from "./locationList.module.css";

const LocationDetail = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("Details");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  const { data: locations = [], isLoading } = useQuery({
    queryKey: ["locations"],
    queryFn: fetchLocations,
  });

  const data =
    locations?.data?.find((loc) => (loc._id?.$oid || loc._id) === id) ||
    locations?.find((loc) => (loc._id?.$oid || loc._id) === id);

  // --- Mutation with Error Handling ---
  const mutation = useMutation({
    mutationFn: (updatedPayload) => updateLocation(id, updatedPayload),
    onSuccess: () => {
      queryClient.invalidateQueries(["locations"]);
      toast.success("Field updated!");
      setEditingField(null);
    },
    onError: (error) => {
      console.error("Update Error:", error.response?.data);
      toast.error(
        error.response?.data?.message || "Check console for 400 error details",
      );
    },
  });

  const handleUpdate = (key) => {
    // Exact same structure jo aapne provide kiya hai
    const payload = {
      name: data?.name || "",
      country: data?.country || "India",
      state: data?.state || "",
      city: data?.city || "",
      fullAddress: data?.fullAddress || data?.address || "",
      pincode: data?.pincode || "",
      image: data?.image || "https://wow.com",
      description: data?.description || "",
      // Override the field that is being edited
      [key]: editValue,
    };

    mutation.mutate(payload);
  };

  if (isLoading)
    return (
      <div className={styles.loaderWrapper}>
        <Loader2 className={styles.spin} size={40} />
      </div>
    );

  // Fields define kar rahe hain jo Figma mein hain
  const detailFields = [
    { label: "Location Name", value: data?.name, key: "name" },
    { label: "Pincode", value: data?.pincode, key: "pincode" },
    { label: "State", value: data?.state, key: "state" },
    { label: "City", value: data?.city, key: "city" },
    {
      label: "Full Address",
      value: data?.fullAddress || data?.address,
      key: "fullAddress",
    },
    { label: "Description", value: data?.description, key: "description" },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.tableCard}>
        <h2 className={styles.tableTitle}>Location Detail</h2>
        <div className={styles.locationBadge}>
          <div className={styles.pinIcon}>
            <MapPin size={18} color="#fff" />
          </div>
          <span>
            Location : {data?._id?.slice(-6).toUpperCase() || "LC-XXXX"}
          </span>
        </div>

        <div className={styles.tabNav}>
          {/* <span
            className={activeTab === "Related" ? styles.activeTab : ""}
            onClick={() => setActiveTab("Related")}
          >
            Related
          </span> */}
          <span
            className={activeTab === "Details" ? styles.activeTab : ""}
            onClick={() => setActiveTab("Details")}
          >
            Details
          </span>
        </div>

        {activeTab === "Details" && (
          <div className={styles.detailsGridContainer}>
            {detailFields.map((field, index) => (
              <div key={index} className={styles.detailRow}>
                {/* Label, Value aur Icon ab is ek wrapper mein inline rahenge */}
                <div className={styles.inlineRowWrapper}>
                  <label className={styles.fieldLabel}>{field.label}</label>

                  <div className={styles.fieldValueWrapper}>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        <input
                          className={styles.inlineInput}
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          autoFocus
                        />
                        <Check
                          size={16}
                          className={styles.saveIcon}
                          onClick={() => handleUpdate(field.key)}
                        />
                        <X
                          size={16}
                          className={styles.cancelIcon}
                          onClick={() => setEditingField(null)}
                        />
                      </div>
                    ) : (
                      <div className={styles.valueWithIcon}>
                        <span className={styles.fieldValue}>
                          {field.value || "N/A"}
                        </span>
                        <Pencil
                          size={14}
                          className={styles.editIconSmall}
                          onClick={() => {
                            setEditingField(field.key);
                            setEditValue(field.value || "");
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LocationDetail;
