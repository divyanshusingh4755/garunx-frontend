import React, { useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  fetchLocations,
  updateLocation,
} from "../../services/locationServices";
import {
  MapPin,
  Pencil,
  Loader2,
  Check,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "react-hot-toast";
import RichTextEditor from "../../components/UI/RichTextEditor";
import styles from "./locationList.module.css";

const LocationDetail = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("Details");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");

  // --- 📡 FETCH LOCATION DETAILS ---
  const { data: apiResponse, isLoading: locLoading } = useQuery({
    queryKey: ["locations"],
    queryFn: fetchLocations,
  });
  const locationsList = apiResponse?.data || apiResponse || [];
  const data = locationsList.find((loc) => (loc._id?.$oid || loc._id) === id);

  // --- 📡 FETCH ALL STATES ---
  const { data: states = [] } = useQuery({
    queryKey: ["allStates"],
    queryFn: async () => {
      const res = await axios.get(
        "https://garunx-backend.onrender.com/api/state/get-all-state",
      );
      return res.data?.data || [];
    },
  });

  // --- 📡 FETCH ALL CITIES ---
  const { data: allCities = [] } = useQuery({
    queryKey: ["allCities"],
    queryFn: async () => {
      const res = await axios.get(
        "https://garunx-backend.onrender.com/api/city/get-all-city",
      );
      return res.data?.data || [];
    },
  });

  // --- 🔍 FILTER CITIES ---
  const filteredCities = useMemo(() => {
    const currentState = editingField === "state" ? editValue : data?.state;
    if (!currentState || currentState === "N/A") return [];

    return allCities.filter(
      (city) => city.state === currentState || city.stateName === currentState,
    );
  }, [allCities, editValue, data?.state, editingField]);

  // --- 🚀 UPDATE MUTATION ---
  const mutation = useMutation({
    mutationFn: (payload) => updateLocation(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["locations"]);
      toast.success("Updated successfully!");
      setEditingField(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Update Failed");
    },
  });

  const handleUpdate = (key) => {
    const payload = {
      name: key === "name" ? editValue : data?.name || "",
      country: "India",
      state: key === "state" ? editValue : data?.state || "",
      city: key === "city" ? editValue : data?.city || "",
      pincode: key === "pincode" ? editValue : data?.pincode || "",
      fullAddress:
        key === "fullAddress"
          ? editValue
          : data?.fullAddress || data?.address || "",
      description: key === "description" ? editValue : data?.description || "",
      image: data?.image || "",
    };
    mutation.mutate(payload);
  };

  if (locLoading)
    return (
      <div className={styles.loaderWrapper}>
        <Loader2 className={styles.spin} size={40} />
      </div>
    );
  if (!data) return <div className={styles.container}>Location not found.</div>;

  return (
    <div className={styles.container}>
      <div className={styles.tableCard}>
        <h2 className={styles.tableTitle}>Location Detail</h2>

        <div className={styles.tabNav}>
          <span
            className={activeTab === "Details" ? styles.activeTab : ""}
            onClick={() => setActiveTab("Details")}
          >
            Details
          </span>
        </div>

        <div className={styles.detailsContentWrapper}>
          <div className={styles.detailsGridContainer}>
            {[
              { label: "Location Name", key: "name", value: data?.name },
              { label: "Pincode", key: "pincode", value: data?.pincode },
              { label: "State", key: "state", value: data?.state },
              { label: "City", key: "city", value: data?.city },
              {
                label: "Full Address",
                key: "fullAddress",
                value: data?.fullAddress || data?.address,
              },
              {
                label: "Description",
                key: "description",
                value: data?.description,
                type: 'html'
              },
            ].map((field) => (
              <div key={field.key} className={styles.detailRow}>
                <div className={styles.inlineRowWrapper}>
                  <label className={styles.fieldLabel}>{field.label}</label>
                  <div className={styles.fieldValueWrapper}>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        {field.key === "state" ? (
                          <select
                            className={styles.inlineSelect}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                          >
                            <option value="">Select State</option>
                            {states?.map((s) => (
                              <option key={s._id} value={s.state || s.name}>
                                {s.state || s.name}
                              </option>
                            ))}
                          </select>
                        ) : field.key === "city" ? (
                          <select
                            className={styles.inlineSelect}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                          >
                            <option value="">Select City</option>
                            {filteredCities?.length > 0 ? (
                              filteredCities.map((c) => (
                                <option key={c._id} value={c.city || c.name}>
                                  {c.city || c.name}
                                </option>
                              ))
                            ) : (
                              <option disabled>No Cities Available</option>
                            )}
                          </select>
                        ) : field.type === 'html' ? (
                          <RichTextEditor
                            value={editValue}
                            onChange={(html) => setEditValue(html)}
                            placeholder="Enter location description..."
                          />
                        ) : (
                          <input
                            className={styles.inlineInput}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                          />
                        )}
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
                        {field.type === 'html' ? (
                          <div
                            className={styles.fieldValue}
                            dangerouslySetInnerHTML={{ __html: field.value || "N/A" }}
                          />
                        ) : (
                          <span className={styles.fieldValue}>
                            {field.value || "N/A"}
                          </span>
                        )}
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

          <div className={styles.imageSectionBottom}>
            <label className={styles.fieldLabel}>Location Image</label>
            <div className={styles.imagePreviewSmall}>
              {data?.image ? (
                <img
                  src={data.image}
                  alt="Loc"
                  className={styles.locationImg}
                />
              ) : (
                <ImageIcon size={24} color="#ccc" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationDetail;
