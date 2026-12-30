import PermissionGuard from "../../components/RBAC/PermissionGuard";
import React, { useState, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchLocationById,
  updateLocation,
  fetchAllStates,
  fetchAllCities,
  uploadLocationImage,
} from "../../services/locationServices";
import { Pencil, Check, X, Image as ImageIcon, Upload } from "lucide-react";
import Loader from "../../components/UI/Loader/Loader";
import { toast } from "react-hot-toast";
import RichTextEditor from "../../components/UI/RichTextEditor";
import styles from "./locationDetail.module.css";

const LocationDetail = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("Details");
  const [editingField, setEditingField] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [editCityId, setEditCityId] = useState("");
  const [uploading, setUploading] = useState(false);
  const imageInput = useRef(null);

  // --- 📡 FETCH LOCATION DETAILS ---
  const {
    data,
    isLoading: locLoading,
    isError: locError,
    error: locationError,
  } = useQuery({
    queryKey: ["location", id],
    queryFn: () => fetchLocationById(id),
    enabled: !!id && id !== "undefined",
  });

  const { data: states = [], isLoading: statesLoading } = useQuery({
    queryKey: ["locationDetailStates"],
    queryFn: () => fetchAllStates({ limit: 100 }),
  });

  const currentStateId = editingField === "state" ? editValue : data?.stateId;
  const {
    data: filteredCities = [],
    isLoading: citiesLoading,
    isError: citiesError,
  } = useQuery({
    queryKey: ["locationDetailCities", currentStateId],
    queryFn: async () => {
      const cities = [];
      for (let page = 1; ; page += 1) {
        const batch = await fetchAllCities({ stateIdFilter: currentStateId, limit: 100, page });
        cities.push(...batch);
        if (batch.length < 100) return cities;
      }
    },
    enabled: Boolean(currentStateId) && currentStateId !== "N/A",
  });

  const changingState = editingField === "state" && editValue !== data?.stateId;

  // --- 🚀 UPDATE MUTATION ---
  const mutation = useMutation({
    mutationFn: (payload) => updateLocation(id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["locations"] }),
        queryClient.invalidateQueries({ queryKey: ["location", id] }),
      ]);
      setEditingField(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || "Update Failed");
    },
  });

  const handleUpdate = (key) => {
    if (mutation.isPending || uploading) return;
    const payload = { [key === "state" ? "stateId" : key === "city" ? "cityId" : key]: editValue };
    if (key === "state") {
      if (!editValue || (changingState && !editCityId)) {
        toast.error("Select a state and city.");
        return;
      }
      if (changingState) payload.cityId = editCityId;
    }
    mutation.mutate(payload);
  };

  const handleImageUpdate = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploading || mutation.isPending) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image.");
      return;
    }
    setUploading(true);
    try {
      const res = await uploadLocationImage(file);
      const url = res?.url || res?.data?.url || res?.imageUrl;
      if (!url) {
        toast.error("Image upload did not return a URL.");
        return;
      }
      await mutation.mutateAsync({ image: url });
    } catch (err) {
      console.error("Image update failed:", err);
    } finally {
      setUploading(false);
    }
  };

  const stateName = useMemo(() => {
    const s = states.find((st) => st.id === data?.stateId);
    let finalState = s?.state || s?.name || data?.state;
    if (typeof finalState === "object" && finalState !== null) {
      finalState = finalState.name || finalState.state || finalState.id || finalState._id;
    }
    return finalState || "N/A";
  }, [states, data?.stateId, data?.state]);

  const cityName = useMemo(() => {
    const c = filteredCities.find((ct) => ct.id === data?.cityId);
    let finalCity = c?.city || c?.name || data?.city;
    if (typeof finalCity === "object" && finalCity !== null) {
      finalCity = finalCity.name || finalCity.city || finalCity.id || finalCity._id;
    }
    return finalCity || "N/A";
  }, [filteredCities, data?.cityId, data?.city]);

  const detailFields = useMemo(
    () => [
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
    ],
    [data, stateName, cityName],
  );

  if (locLoading) return <Loader fullPage={true} text="Loading Location Details..." />;
  if (locError && !data && locationError?.response?.status !== 404)
    return <div className={styles.container}>Unable to load location details.</div>;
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
              <div
                key={field.key}
                className={`${styles.detailRow} ${editingField === field.key && (field.type === "html" || changingState) ? styles.expandedEditor : ""}`}
              >
                <div className={styles.inlineRowWrapper}>
                  <label className={styles.fieldLabel}>{field.label}</label>
                  <div className={styles.fieldValueWrapper}>
                    {editingField === field.key ? (
                      <div className={styles.editInputGroup}>
                        {field.key === "state" ? (
                          <div className={styles.selectGroup}>
                            <select
                              className={styles.inlineSelect}
                              aria-label="State"
                              value={editValue}
                              disabled={statesLoading || mutation.isPending}
                              onChange={(e) => {
                                setEditValue(e.target.value);
                                setEditCityId(
                                  e.target.value === data?.stateId ? data?.cityId || "" : "",
                                );
                              }}
                            >
                              <option value="">Select State</option>
                              {states?.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.state || s.name}
                                </option>
                              ))}
                            </select>
                            {changingState && (
                              <select
                                className={styles.inlineSelect}
                                aria-label="City in selected state"
                                value={editCityId}
                                disabled={
                                  citiesLoading || citiesError || !editValue || mutation.isPending
                                }
                                onChange={(e) => setEditCityId(e.target.value)}
                              >
                                <option value="">
                                  {citiesLoading
                                    ? "Loading cities..."
                                    : citiesError
                                      ? "Unable to load cities"
                                      : "Select City"}
                                </option>
                                {filteredCities.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.city || c.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        ) : field.key === "city" ? (
                          <select
                            className={styles.inlineSelect}
                            aria-label={field.label}
                            disabled={citiesLoading || citiesError || mutation.isPending}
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
                          <div className={styles.richEditor}>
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
                            aria-label={field.label}
                            disabled={mutation.isPending}
                            autoFocus
                          />
                        )}
                        <div className={styles.editActions}>
                          <PermissionGuard capability="location.update">
                            <button
                              type="button"
                              className={styles.saveIcon}
                              aria-label={`Save ${field.label}`}
                              disabled={
                                mutation.isPending ||
                                uploading ||
                                (changingState && (!editCityId || citiesLoading || citiesError)) ||
                                ((field.key === "state" || field.key === "city") && !editValue)
                              }
                              onClick={() => handleUpdate(field.key)}
                            >
                              <Check size={16} />
                            </button>
                          </PermissionGuard>
                          <button
                            type="button"
                            className={styles.cancelIcon}
                            aria-label={`Cancel ${field.label}`}
                            disabled={mutation.isPending}
                            onClick={() => setEditingField(null)}
                          >
                            <X size={16} />
                          </button>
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
                          <span className={styles.fieldValue}>{field.value || "N/A"}</span>
                        )}
                        <PermissionGuard capability="location.update">
                          <button
                            type="button"
                            className={styles.editIconSmall}
                            aria-label={`Edit ${field.label}`}
                            disabled={mutation.isPending || uploading}
                            onClick={() => {
                              setEditCityId(data?.cityId || "");
                              setEditingField(field.key);
                              setEditValue(
                                field.key === "state"
                                  ? data?.stateId
                                  : field.key === "city"
                                    ? data?.cityId
                                    : field.value || "",
                              );
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                        </PermissionGuard>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.imageSectionBottom}>
            <label className={styles.fieldLabel}>Location Image</label>
            <div className={styles.fieldValueWrapper}>
              <button
                type="button"
                className={styles.detailImageContainer}
                aria-label="Change location image"
                disabled={uploading || mutation.isPending}
                onClick={() => imageInput.current?.click()}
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
                    <ImageIcon size={40} color="#a3aed0" />
                    <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                  </div>
                )}
              </button>
              <input
                ref={imageInput}
                type="file"
                hidden
                accept="image/*"
                onChange={handleImageUpdate}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationDetail;
