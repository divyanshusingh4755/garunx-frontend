import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Trash2, Loader2, X } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import { fetchLocations } from "../../../../services/locationServices";
// We'll import API functions when provided
import { updatePackage } from "../../../../services/packageServices"; 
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
  const [selectedLocIds, setSelectedLocIds] = useState([]);

  // Mock mapped locations for now from pkg.locations
  const mappedLocations = pkg.locations || [];

  const { data: allLocationsRes, isLoading } = useQuery({
    queryKey: ["allLocationsForSelection"],
    queryFn: fetchLocations
  });
  
  const allLocationsList = useMemo(() => allLocationsRes?.data || allLocationsRes || [], [allLocationsRes]);

  const addLocationsMutation = useMutation({
    mutationFn: async (locationNames) => {
        // Will be replaced with proper API call
        const currentLocs = pkg.locations?.map(l => typeof l === 'string' ? l : l.name) || [];
        const newLocs = [...new Set([...currentLocs, ...locationNames])];
        return updatePackage(pkg._id || pkg.id, { locations: newLocs });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      setIsModalOpen(false);
      setSelectedLocIds([]);
      toast.success("Locations added!");
    }
  });

  const removeLocationMutation = useMutation({
    mutationFn: async (locName) => {
        // Will be replaced with proper API call
        const currentLocs = pkg.locations?.map(l => typeof l === 'string' ? l : l.name) || [];
        const newLocs = currentLocs.filter(l => l !== locName);
        return updatePackage(pkg._id || pkg.id, { locations: newLocs });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      toast.success("Location removed!");
    }
  });

  const handleToggleLocSelection = (locName) => {
    setSelectedLocIds((prev) =>
      prev.includes(locName) ? prev.filter((i) => i !== locName) : [...prev, locName]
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
              const locName = typeof loc === 'string' ? loc : loc.name;
              return (
                <button 
                  className={styles.deleteBtnTable}
                  onClick={() => {
                    if (window.confirm("Remove this location?")) {
                      removeLocationMutation.mutate(locName);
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
                <input type="text" placeholder="Search locations..." />
              </div>
              <div className={styles.optionsListGrid}>
                {allLocationsList.map((loc) => {
                  const isSelected = selectedLocIds.includes(loc.name);
                  const isAlreadyMapped = mappedLocations.some(ml => (typeof ml === 'string' ? ml : ml.name) === loc.name);
                  if (isAlreadyMapped) return null;

                  return (
                    <div 
                      key={findId(loc)}
                      className={`${styles.optionCard} ${isSelected ? styles.optionCardSelected : ""}`}
                      onClick={() => handleToggleLocSelection(loc.name)}
                    >
                      <span>{loc.name}</span>
                    </div>
                  );
                })}
              </div>
              <div className={styles.modalFooterActions}>
                <button className="gx-btn-neutral" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button 
                  className="gx-btn-primary" 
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
