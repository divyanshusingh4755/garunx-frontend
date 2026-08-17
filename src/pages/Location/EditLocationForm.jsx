import React, { useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  fetchLocationById,
  updateLocation,
  fetchAllStates,
  fetchAllCities,
  uploadLocationImage,
} from "../../services/locationServices";
import {
  MapPin,
  Pencil,
  Loader2,
  Check,
  X,
  Image as ImageIcon,
  Upload,
} from "lucide-react";
import Loader from "../../components/UI/Loader/Loader";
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
  const { data, isLoading: locLoading } = useQuery({
    queryKey: ["location", id],
    queryFn: () => fetchLocationById(id),
    enabled: !!id && id !== "undefined",
  });

  // --- 📡 FETCH ALL STATES ---
  const { data: states = [] } = useQuery({
    queryKey: ["allStates"],
    queryFn: fetchAllStates,
  });

  // --- 📡 FETCH ALL CITIES ---
  const { data: allCities = [] } = useQuery({
    queryKey: ["allCities"],
    queryFn: fetchAllCities,
  });

  // --- 🔍 FILTER CITIES ---
  const filteredCities = useMemo(() => {
    const currentStateId = editingField === "state" ? editValue : data?.stateId;
    if (!currentStateId || currentStateId === "N/A") return [];

    return allCities.filter(
      (city) => city.stateIdVal === currentStateId || city.stateId?._id === currentStateId,
    );
  }, [allCities, editValue, data?.stateId, editingField]);

  // --- 🚀 UPDATE MUTATION ---
  const mutation = useMutation({
    mutationFn: (payload) => updateLocation(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries(["locations"]);
      queryClient.invalidateQueries(["location", id]);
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
      stateId: key === "state" ? editValue : data?.stateId || "",
      cityId: key === "city" ? editValue : data?.cityId || "",
      pincode: key === "pincode" ? editValue : data?.pincode || "",
      fullAddress:
        key === "fullAddress"
          ? editValue
          : data?.fullAddress || data?.address || "",
      description: key === "description" ? editValue : data?.description || "",
      image: data?.image || "",
      location: data?.location || { type: "Point", coordinates: [0, 0] },
    };
    mutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await uploadLocationImage(file);
      const url = res.url || res.data?.url || res.imageUrl;
      if (url && data) {
        mutation.mutate({
          ...data,
          country: "India", // Make sure country is always set
          image: url,
        });
      }
    } catch (err) {
      console.error("Image update failed:", err);
    }
  };

  const stateName = useMemo(() => {
    const s = states.find((st) => st.id === data?.stateId);
    let finalState = s?.state || s?.name || data?.state;
    if (typeof finalState === 'object' && finalState !== null) {
      finalState = finalState.name || finalState.state || finalState.id || finalState._id;
    }
    return finalState || "N/A";
  }, [states, data?.stateId, data?.state]);

  const cityName = useMemo(() => {
    const c = allCities.find((ct) => ct.id === data?.cityId);
    let finalCity = c?.city || c?.name || data?.city;
    if (typeof finalCity === 'object' && finalCity !== null) {
      finalCity = finalCity.name || finalCity.city || finalCity.id || finalCity._id;
    }
    return finalCity || "N/A";
  }, [allCities, data?.cityId, data?.city]);

  const detailFields = useMemo(() => [
    { label: "Location Name", key: "name", value: data?.name },
    { label: "Pincode", key: "pincode", value: data?.pincode },
    { label: "State", key: "state", value: stateName },
    { label: "City", key: "city", value: cityName },
    {
      label: "Full Address",
      key: "fullAddress",
      value: data?.fullAddress || data?.address,
    },
    {
      label: "Description",
      key: "description",
      value: data?.description,
      type: "html",
    },
  ], [data, stateName, cityName]);

  if (locLoading) return <Loader fullPage={true} text="Loading Location Details..." />;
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
            {detailFields.map((field) => (
              <div key={field.key} className={styles.detailRow}>
                <div className={styles.inlineRowWrapper}>
                  <label className={styles.fieldLabel}>{field.label}</label>
                  <div className={styles.fieldValueWrapper}>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup} style={field.type === "html" ? { flexDirection: "column", minWidth: "300px", alignItems: "flex-end" } : {}}>
                        {field.key === "state" ? (
                          <select
                            className={styles.inlineSelect}
                            value={editValue}
                            onChange={(e) => {
                              setEditValue(e.target.value);
                              setEditingField("state");
                            }}
                          >
                            <option value="">Select State</option>
                            {states?.map((s) => (
                              <option key={s.id} value={s.id}>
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
                                <option key={c.id} value={c.id}>
                                  {c.city || c.name}
                                </option>
                              ))
                            ) : (
                              <option disabled>No Cities Available</option>
                            )}
                          </select>
                        ) : field.type === "html" ? (
                          <div style={{ width: "100%", border: "1px solid #e2e8f0", borderRadius: "8px", overflow: "hidden" }}>
                            <RichTextEditor
                              value={editValue}
                              onChange={(html) => setEditValue(html)}
                              placeholder="Enter location description..."
                            />
                          </div>
                        ) : (
                          <input
                            className={styles.inlineInput}
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            autoFocus
                          />
                        )}
                        <div style={{ display: "flex", gap: "10px", marginTop: field.type === "html" ? "5px" : "0" }}>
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
                      </div>
                    ) : (
                      <div className={styles.valueWithIcon}>
                        {field.type === "html" ? (
                          <div
                            className={styles.fieldValue}
                            dangerouslySetInnerHTML={{
                              __html: field.value || "N/A",
                            }}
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
                            setEditValue(
                              field.key === "state"
                                ? data?.stateId
                                : field.key === "city"
                                ? data?.cityId
                                : field.value || ""
                            );
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.imageSectionBottom} style={{ gridColumn: "1 / span 2", borderBottom: 'none', paddingLeft: "30px", marginTop: "15px" }}>
            <label className={styles.fieldLabel} style={{ marginBottom: "12px", display: "block" }}>Location Image</label>
            <div className={styles.fieldValueWrapper}>
              <div 
                className={styles.detailImageContainer} 
                onClick={() => document.getElementById("locDetailImageInput").click()}
              >
                {data?.image ? (
                  <div className={styles.detailImageWrapper}>
                    <img
                      src={data.image}
                      alt="Location Preview"
                      className={styles.detailPreviewImg}
                    />
                    <div className={styles.imageEditOverlay}>
                      <Upload size={20} />
                      <span>Change Image</span>
                    </div>
                  </div>
                ) : (
                  <div className={styles.detailImageFallback}>
                    <Tag size={48} color="#a3aed0" />
                    <span>Upload Image</span>
                  </div>
                )}
                <input id="locDetailImageInput" type="file" hidden accept="image/*" onChange={handleImageUpdate} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationDetail;
