import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Trash2, Loader2, X, Check, CheckCircle2 } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import { fetchLocations } from "../../../../services/locationServices";
import { addPackageLocations, removePackageLocation } from "../../../../services/packageServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id;
};

const PackageLocations = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState("");
  const [selectedLocIds, setSelectedLocIds] = useState([]);

  // Mock mapped locations for now from pkg.locations
  const mappedLocations = pkg.locations || [];

  const { data: allLocationsRes, isLoading } = useQuery({
    queryKey: ["allLocationsForSelection"],
    queryFn: fetchLocations
  });
  
  const allLocationsList = useMemo(() => allLocationsRes?.data || allLocationsRes || [], [allLocationsRes]);

  const addLocationsMutation = useMutation({
    mutationFn: async (locationIds) => {
      // Build location objects from selected IDs
      const locationObjects = locationIds.map(id => {
        const loc = allLocationsList.find(l => findId(l) === id) || {};
        return {
          name: loc.name || loc.cityName || "",
          locationId: id,
          isActive: true,
        };
      });
      // POST to /package/:id/locations
      const pkgId = pkg._id || pkg.id;
      console.log('POST /package/locations payload:', locationObjects);
      return addPackageLocations(pkgId, locationObjects);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      setIsModalOpen(false);
      setSelectedLocIds([]);
      toast.success("Locations added!");
    }
  });

  const removeLocationMutation = useMutation({
    mutationFn: async (locId) => {
      // Build updated array excluding removed location
      const existing = pkg.locations || [];
      const updated = existing
        .filter(l => {
          const id = typeof l === 'string' ? l : (l.locationId || l._id || l.id);
          return id !== locId;
        })
        .map(l => ({
          name: l.name || l.cityName || "",
          locationId: l.locationId || l._id || l.id,
          isActive: l.isActive !== undefined ? l.isActive : true,
        }));
      const pkgId = pkg._id || pkg.id;
      return removePackageLocation(pkgId, updated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      toast.success("Location removed!");
    }
  });

  const handleToggleLocSelection = (locId) => {
    setSelectedLocIds((prev) =>
      prev.includes(locId) ? prev.filter((i) => i !== locId) : [...prev, locId]
    );
  };

  const handleAddLocations = () => {
    if (selectedLocIds.length === 0) return toast.error("Select at least one location");
    addLocationsMutation.mutate(selectedLocIds);
  };

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Locations</h3>
        <button className={styles.addNewBtn} onClick={() => setIsModalOpen(true)}>
          <PlusCircle size={16} /> Add Location
        </button>
      </div>

      <Table
        columns={[
          {
            header: "Location Name",
            key: "name",
            render: (loc) => typeof loc === "string" ? loc : loc.name || loc.cityName,
          },
          {
            header: "Status",
            key: "isActive",
            render: () => <span style={{ color: "#000", fontWeight: 400 }}>Active</span>,
          },
          {
            header: "Actions",
            key: "actions",
            render: (loc) => {
              const locId = findId(loc);
              return (
                <button 
                  className={styles.deleteBtnTable}
                  onClick={() => {
                    if (window.confirm("Remove this location?")) {
                      removeLocationMutation.mutate(locId);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
              );
            },
          },
        ]}
        data={mappedLocations}
      />

      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Locations">
          {isLoading ? (
            <div className={styles.loaderWrapper}><Loader2 className="gx-spin" /></div>
          ) : (
            <div className={styles.selectionModalBody}>
              <div className={styles.searchBox}>
                <Search size={18} color="#707eae" />
                <input type="text" placeholder="Search locations..." value={locationSearch} onChange={(e) => setLocationSearch(e.target.value)} className={styles.priceInput} />
              </div>
              <div className={styles.optionsListGrid}>
                {allLocationsList
                  .filter((loc) =>
                    (loc.name || loc.cityName || "")
                      .toLowerCase()
                      .includes(locationSearch.toLowerCase()),
                  )
                  .map((loc) => {
                    const locId = findId(loc);
                    const isAlreadyAdded = (
                      (pkg.locations || [] )
                    ).some(
                      (l) =>
                        findId(l) === locId || l.locationId === locId,
                    );
                    const isSelected = selectedLocIds.includes(locId);

                    return (
                      <div
                        key={locId}
                        className={`${styles.selectionCard} ${isSelected ? styles.selectionCardActive : ""}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isAlreadyAdded)
                            handleToggleLocSelection(locId);
                        }}
                        style={{
                          opacity: isAlreadyAdded ? 0.5 : 1,
                          cursor: isAlreadyAdded ? "default" : "pointer",
                          background: isSelected ? "#f0f9ff" : "transparent",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "2px",
                        }}
                      >
                        <span style={{ fontSize: "13px", color: isSelected ? "#1089cb" : "#1e293b", fontWeight: isSelected ? 600 : 400 }}>
                          {loc.name || loc.cityName}
                        </span>
                        {isSelected ? (
                          <Check size={14} color="#1089cb" />
                        ) : (
                          isAlreadyAdded && (
                            <CheckCircle2 size={14} color="#05cd99" />
                          )
                        )}
                      </div>
                    );
                  })}
              </div>
              <div className={styles.modalFooterActions}>
                <button className={styles.backBtn} onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button
                  className={styles.addNewBtn}
                  onClick={handleAddLocations}
                  disabled={addLocationsMutation.isLoading || selectedLocIds.length === 0}
                >
                  {addLocationsMutation.isLoading ? "Adding..." : `Add ${selectedLocIds.length} Locations`}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};

export default PackageLocations;
