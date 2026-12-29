import { usePermission } from "../../../../hooks/usePermission";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Trash2, Loader2, X, Check, Search, ChevronRight } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import {
  fetchAllLocationsForSelection,
} from "../../../../services/locationServices";
import {
  matchesLocationSearch,
  formatLocationOption,
} from "../../../catalogueSelection.mjs";
import { addPackageLocations, deletePackageLocation } from "../../../../services/packageServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../../hooks/useDebouncedSearch";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id || obj.locationId;
};

const PackageLocations = ({ pkg }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { search: locationSearch, debouncedSearch: appliedLocationSearch, setSearch: setLocationSearch, submitSearch: submitLocationSearch, clearSearch: clearLocationSearch, } = useDebouncedSearch({ delay: 400 });
  const [selectedLocIds, setSelectedLocIds] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const mappedLocations = pkg.locations || [];

  const {
    data: allLocationsRes,
    isFetching: isFetchingLocations,
    isError: isLocationsError,
    refetch: refetchLocations,
  } = useQuery({
    queryKey: [
      "locations",
      "selection",
    ],

    queryFn: fetchAllLocationsForSelection,

    staleTime: 60 * 1000,
  });

  const allLocationsList = useMemo(
    () => allLocationsRes?.data || allLocationsRes || [],
    [allLocationsRes]
  );

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const saveLocationsMutation = useMutation({
    mutationFn: async ({ locIds, isDelete }) => {
      if (!canAccess("package.manage_locations")) throw new Error("Access denied");
      const locationObjects = locIds.map((id) => {
        const loc = allLocationsList.find((l) => findId(l) === id) || {};
        return {
          name: loc.name || loc.cityName || "",
          locationId: id,
          isActive: true,
        };
      });
      const pkgId = pkg._id || pkg.id;
      return addPackageLocations(pkgId, locationObjects, isDelete);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "packageDetail",
          pkg._id || pkg.id
        ],
      });
      setIsModalOpen(false);
      setSelectedLocIds([]);
      clearLocationSearch();
      setIsDropdownOpen(false);
    },
  });

  const deleteLocationMutation = useMutation({
    mutationFn: async (locId) => {
      if (!canAccess("package.manage_locations")) throw new Error("Access denied");
      const pkgId = pkg._id || pkg.id;
      return deletePackageLocation(pkgId, locId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "packageDetail",
          pkg._id || pkg.id
        ],
      });
    },
  });

  const handleOpenModal = () => {
    if (!canAccess("package.manage_locations")) { toast.error("Access denied"); return; }
    // Pre-fill with currently mapped locations
    const currentIds = mappedLocations.map(
      (l) => l.locationId || findId(l)
    ).filter(Boolean);
    setSelectedLocIds(currentIds);
    clearLocationSearch();
    setIsDropdownOpen(false);
    setIsModalOpen(true);
  };

  const handleToggle = (locId) => {
    setSelectedLocIds((prev) =>
      prev.includes(locId) ? prev.filter((i) => i !== locId) : [...prev, locId]
    );
  };

  const handleDeleteLocation = (loc) => {
    if (!canAccess("package.manage_locations")) { toast.error("Access denied"); return; }
    if (!window.confirm("Are you sure you want to remove this location from the package?")) return;
    const locId = findId(loc);
    deleteLocationMutation.mutate(locId);
  };

  const filteredList = useMemo(
    () =>
      allLocationsList.filter(loc =>
        matchesLocationSearch(
          loc,
          appliedLocationSearch
        )
      ),

    [
      allLocationsList,
      appliedLocationSearch,
    ]
  );

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Locations</h3>
        <button disabled={!canAccess("package.manage_locations")} className={styles.addNewBtn} onClick={handleOpenModal}>
          <PlusCircle size={16} /> Manage Locations
        </button>
      </div>

      <Table
        loading={false}
        columns={[
          {
            header: "Location Name",
            key: "name",
            render: (loc) =>
              typeof loc === "string" ? loc : loc.name || loc.cityName || "—",
          },
          {
            header: "Status",
            key: "isActive",
            render: () => (
              <span
                style={{
                  fontSize: "12px",
                  color: "#05cd99",
                  background: "#f0fdf4",
                  padding: "2px 8px",
                  borderRadius: "20px",
                  border: "1px solid #bbf7d0",
                  fontWeight: 500,
                }}
              >
                Active
              </span>
            ),
          },
          {
            header: "Actions",
            key: "actions",
            render: (loc) => (
              <div style={{ display: "flex", gap: "8px" }}>
                <button disabled={!canAccess("package.manage_locations")}
                  className={styles.deleteBtnTable}
                  title="Remove Location"
                  onClick={() => handleDeleteLocation(loc)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ),
          }
        ]}
        data={mappedLocations}
      />

      {canAccess("package.manage_locations") && isModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => {
            setIsModalOpen(false);
            setIsDropdownOpen(false);
          }}
          title="Manage Locations"
        >
          <div
            className={styles.modalContent}
            style={{ padding: "20px", position: "relative" }}
          >
            <label
              className={styles.fieldLabel}
              style={{ marginBottom: "10px", display: "block" }}
            >
              Select locations to add / remove
            </label>

            {/* Dropdown Trigger */}
            <div
              ref={dropdownRef}
              style={{ position: "relative", marginBottom: "16px" }}
            >
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                style={{
                  width: "100%",
                  textAlign: "left",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  cursor: "pointer",
                  background: "#fff",
                  padding: "12px 15px",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  fontSize: "14px",
                }}
              >
                <span
                  style={{
                    color: selectedLocIds.length ? "#1b2559" : "#a3aed0",
                  }}
                >
                  {selectedLocIds.length
                    ? `${selectedLocIds.length} Location${selectedLocIds.length > 1 ? "s" : ""} Selected`
                    : "Select Location..."}
                </span>
                <ChevronRight
                  size={18}
                  style={{
                    transform: isDropdownOpen ? "rotate(90deg)" : "none",
                    transition: "transform 0.2s",
                    color: "#a3aed0",
                  }}
                />
              </button>

              {isDropdownOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    zIndex: 1000,
                    background: "#fff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    boxShadow: "0 15px 35px rgba(0,0,0,0.15)",
                    marginTop: "5px",
                    padding: "10px",
                  }}
                >
                  {/* Search inside dropdown */}
                  <div
                    style={{ marginBottom: "10px" }}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <SearchInput
                      value={locationSearch}
                      onChange={setLocationSearch}
                      onSearch={submitLocationSearch}
                      ariaLabel="Search package locations"
                      fullWidth
                    />
                  </div>

                  <div style={{ maxHeight: "220px", overflowY: "auto" }}>
                    {isLocationsError ? (
                      <div
                        style={{
                          padding: "15px",
                          textAlign: "center",
                          fontSize: "13px",
                        }}
                      >
                        <p>Unable to load locations.</p>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            refetchLocations();
                          }}
                        >
                          Retry
                        </button>
                      </div>
                    ) : isFetchingLocations ? (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          padding: "20px",
                        }}
                      >
                        <Loader2 className="gx-spin" size={20} color="#1089cb" />
                      </div>
                    ) : filteredList.length === 0 ? (
                      <div
                        style={{
                          textAlign: "center",
                          padding: "20px",
                          color: "#94a3b8",
                          fontSize: "13px",
                        }}
                      >
                        No locations found
                      </div>
                    ) : (
                      filteredList.map((loc) => {
                        const locId = findId(loc);
                        const isSelected = selectedLocIds.includes(locId);
                        return (
                          <div
                            key={locId}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggle(locId);
                            }}
                            style={{
                              padding: "10px 12px",
                              borderRadius: "6px",
                              cursor: "pointer",
                              background: isSelected ? "#f0f9ff" : "transparent",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "2px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "13px",
                                color: isSelected ? "#1089cb" : "#1e293b",
                                fontWeight: isSelected ? 600 : 400,
                              }}
                            >
                              {formatLocationOption(loc)}
                            </span>
                            {isSelected && <Check size={14} color="#1089cb" />}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Selected Chips */}
            {selectedLocIds.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "20px",
                }}
              >
                {selectedLocIds.map((lid) => {
                  const loc =
                    allLocationsList.find((l) => findId(l) === lid) ||
                    mappedLocations.find(
                      (l) => (l.locationId || findId(l)) === lid
                    ) ||
                    {};
                  return (
                    <div
                      key={lid}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        background: "#f1f5f9",
                        padding: "4px 12px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        border: "1px solid #e2e8f0",
                      }}
                    >
                      <span style={{ color: "#1e293b", fontWeight: 500 }}>
                        {loc.name || loc.cityName || lid.slice(-6)}
                      </span>
                      <X
                        size={14}
                        style={{ cursor: "pointer", color: "#64748b" }}
                        onClick={() => handleToggle(lid)}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer Buttons */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "12px",
                borderTop: "1px solid #f1f5f9",
                paddingTop: "15px",
              }}
            >
              <button
                className={styles.modalCancelBtn}
                style={{ padding: "10px 30px", borderRadius: "10px", minWidth: "120px" }}
                onClick={() => {
                  setIsModalOpen(false);
                  setIsDropdownOpen(false);
                  setSelectedLocIds([]);
                  clearLocationSearch();
                }}
              >
                Cancel
              </button>
              <button
                className={styles.addNewBtn}
                style={{ padding: "10px 30px", borderRadius: "10px", minWidth: "120px" }}
                disabled={saveLocationsMutation.isPending}
                onClick={() => saveLocationsMutation.mutate({ locIds: selectedLocIds, isDelete: false })}
              >
                {saveLocationsMutation.isPending ? (
                  <Loader2 className="gx-spin" size={18} />
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default PackageLocations;
