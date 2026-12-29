import { usePermission } from "../../../../hooks/usePermission";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Trash2, Loader2, X, Check, ChevronRight } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import {
  fetchAllTiersForSelection,
} from "../../../../services/tierServices";
import {
  matchesTierSearch,
} from "../../../catalogueSelection.mjs";
import { addPackageTiers, deletePackageTier } from "../../../../services/packageServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";
import SearchInput from "../../../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../../../hooks/useDebouncedSearch";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id || obj.tierId;
};

const PackageTiers = ({ pkg }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTierIds, setSelectedTierIds] = useState([]);
  const { search: tierSearch, debouncedSearch: appliedTierSearch, setSearch: setTierSearch, submitSearch: submitTierSearch, clearSearch: clearTierSearch } = useDebouncedSearch({ delay: 400 });
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const mappedTiers = pkg.tiers || [];

  const {
    data: allTiersRes,
    isFetching: isFetchingTiers,
    isError: isTiersError,
    refetch: refetchTiers,
  } = useQuery({
    queryKey: [
      "tiers",
      "selection",
    ],

    queryFn: fetchAllTiersForSelection,

    staleTime: 60 * 1000,
  });

  const allTiersList = useMemo(
    () => allTiersRes?.data || allTiersRes || [],
    [allTiersRes]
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

  const saveTiersMutation = useMutation({
    mutationFn: async ({ tierIds, isDelete }) => {
      if (!canAccess("package.manage_tiers")) throw new Error("Access denied");
      const tierObjects = tierIds.map((id) => {
        const t = allTiersList.find((at) => findId(at) === id) || {};
        return {
          name: t.name || t.tierName || "",
          tierId: id
        };
      });
      const pkgId = pkg._id || pkg.id;
      return addPackageTiers(pkgId, tierObjects, isDelete);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "packageDetail",
          pkg._id || pkg.id
        ],
      });
      setIsModalOpen(false);
      setSelectedTierIds([]);
      clearTierSearch();
      setIsDropdownOpen(false);
    },
  });

  const deleteTierMutation = useMutation({
    mutationFn: async (tierId) => {
      if (!canAccess("package.manage_tiers")) throw new Error("Access denied");
      const pkgId = pkg._id || pkg.id;
      return deletePackageTier(pkgId, tierId);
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
    if (!canAccess("package.manage_tiers")) { toast.error("Access denied"); return; }
    // Pre-fill with currently mapped tiers
    const currentIds = mappedTiers
      .map((t) => t.tierId || findId(t))
      .filter(Boolean);
    setSelectedTierIds(currentIds);
    clearTierSearch();
    setIsDropdownOpen(false);
    setIsModalOpen(true);
  };

  const handleToggle = (tierId) => {
    setSelectedTierIds((prev) =>
      prev.includes(tierId) ? prev.filter((i) => i !== tierId) : [...prev, tierId]
    );
  };

  const handleDeleteTier = (tier) => {
    if (!canAccess("package.manage_tiers")) { toast.error("Access denied"); return; }
    if (!window.confirm("Are you sure you want to remove this tier from the package?")) return;
    const tierId = findId(tier);
    deleteTierMutation.mutate(tierId);
  };

  const filteredList = useMemo(
    () =>
      allTiersList.filter(tier =>
        matchesTierSearch(
          tier,
          appliedTierSearch
        )
      ),

    [
      allTiersList,
      appliedTierSearch,
    ]
  );

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Package Tiers</h3>
        <button disabled={!canAccess("package.manage_tiers")} className={styles.addNewBtn} onClick={handleOpenModal}>
          <PlusCircle size={16} /> Manage Tiers
        </button>
      </div>

      <Table
        loading={false}
        columns={[
          {
            header: "Tier Name",
            key: "name",
            render: (t) => t.name || t.tierName || "—",
          },
          {
            header: "Type",
            key: "type",
            render: (t) => (
              <span style={{ textTransform: "capitalize" }}>
                {t.type || "Standard"}
              </span>
            ),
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
            render: (tier) => (
              <div style={{ display: "flex", gap: "8px" }}>
                <button disabled={!canAccess("package.manage_tiers")}
                  className={styles.deleteBtnTable}
                  title="Remove Tier"
                  onClick={() => handleDeleteTier(tier)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ),
          }
        ]}
        data={mappedTiers}
      />

      {canAccess("package.manage_tiers") && isModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => {
            setIsModalOpen(false);
            setIsDropdownOpen(false);
          }}
          title="Manage Tiers"
        >
          <div
            className={styles.modalContent}
            style={{ padding: "20px", position: "relative" }}
          >
            <label
              className={styles.fieldLabel}
              style={{ marginBottom: "10px", display: "block" }}
            >
              Select tiers to add / remove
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
                    color: selectedTierIds.length ? "#1b2559" : "#a3aed0",
                  }}
                >
                  {selectedTierIds.length
                    ? `${selectedTierIds.length} Tier${selectedTierIds.length > 1 ? "s" : ""} Selected`
                    : "Select Tier..."}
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
                      value={tierSearch}
                      onChange={setTierSearch}
                      onSearch={submitTierSearch}
                      ariaLabel="Search package tiers"
                      fullWidth
                    />
                  </div>

                  <div style={{ maxHeight: "220px", overflowY: "auto" }}>
                    {isTiersError ? (
                      <div
                        style={{
                          padding: "15px",
                          textAlign: "center",
                          fontSize: "13px",
                        }}
                      >
                        <p>Unable to load tiers.</p>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            refetchTiers();
                          }}
                        >
                          Retry
                        </button>
                      </div>
                    ) : isFetchingTiers ? (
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
                        No tiers found
                      </div>
                    ) : (
                      filteredList.map((tier) => {
                        const tId = findId(tier);
                        const isSelected = selectedTierIds.includes(tId);
                        return (
                          <div
                            key={tId}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggle(tId);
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
                              {tier.name || tier.tierName}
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
            {selectedTierIds.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  marginBottom: "20px",
                }}
              >
                {selectedTierIds.map((tid) => {
                  const tier =
                    allTiersList.find((t) => findId(t) === tid) ||
                    mappedTiers.find((t) => (t.tierId || findId(t)) === tid) ||
                    {};
                  return (
                    <div
                      key={tid}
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
                        {tier.name || tier.tierName || tid.slice(-6)}
                      </span>
                      <X
                        size={14}
                        style={{ cursor: "pointer", color: "#64748b" }}
                        onClick={() => handleToggle(tid)}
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
                  setSelectedTierIds([]);
                  clearTierSearch();
                }}
              >
                Cancel
              </button>
              <button
                className={styles.addNewBtn}
                style={{ padding: "10px 30px", borderRadius: "10px", minWidth: "120px" }}
                disabled={saveTiersMutation.isPending}
                onClick={() => saveTiersMutation.mutate({ tierIds: selectedTierIds, isDelete: false })}
              >
                {saveTiersMutation.isPending ? (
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

export default PackageTiers;
