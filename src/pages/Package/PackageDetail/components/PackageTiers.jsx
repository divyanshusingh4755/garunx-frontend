import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Trash2, Loader2, X } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import { fetchTiers } from "../../../../services/tierServices";
import { updatePackage } from "../../../../services/packageServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id;
};

const PackageTiers = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTierIds, setSelectedTierIds] = useState([]);
  const [tierSearch, setTierSearch] = useState("");

  // Mock mapped tiers for now from pkg.tiers
  const mappedTiers = pkg.tiers || [];

  const { data: allTiersRes, isLoading } = useQuery({
    queryKey: ["allTiersForSelection"],
    queryFn: fetchTiers
  });
  
  const allTiersList = useMemo(() => allTiersRes?.data || allTiersRes || [], [allTiersRes]);

  const addTiersMutation = useMutation({
    mutationFn: async (tierIds) => {
        // Find tier names based on ids for the mock update
        const tierNames = tierIds.map(id => {
            const t = allTiersList.find(at => findId(at) === id);
            return t ? { name: t.name, tierId: id } : { tierId: id };
        });
        
        const currentTiers = pkg.tiers || [];
        // Prevent duplicates
        const newTiers = [...currentTiers];
        tierNames.forEach(t => {
            if(!newTiers.some(ext => ext.tierId === t.tierId)) {
                newTiers.push(t);
            }
        });

        return updatePackage(pkg._id || pkg.id, { tiers: newTiers });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      setIsModalOpen(false);
      setSelectedTierIds([]);
      toast.success("Tiers added!");
    }
  });

  const removeTierMutation = useMutation({
    mutationFn: async (tierId) => {
        const currentTiers = pkg.tiers || [];
        const newTiers = currentTiers.filter(t => t.tierId !== tierId);
        return updatePackage(pkg._id || pkg.id, { tiers: newTiers });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      toast.success("Tier removed!");
    }
  });

  const handleToggleTierSelection = (tierId) => {
    setSelectedTierIds((prev) =>
      prev.includes(tierId) ? prev.filter((i) => i !== tierId) : [...prev, tierId]
    );
  };

  const handleAddTiers = () => {
    if (selectedTierIds.length === 0) return toast.error("Select at least one tier");
    addTiersMutation.mutate(selectedTierIds);
  };

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Package Tiers</h3>
        <button className={styles.addNewBtn} onClick={() => setIsModalOpen(true)}>
          <PlusCircle size={16} /> Add Tier
        </button>
      </div>

      <Table
        columns={[
          {
            header: "Tier Name",
            key: "name",
            render: (t) => t.name || t.tierName,
          },
          {
            header: "Type",
            key: "type",
            render: (t) => <span style={{ textTransform: "capitalize" }}>{t.type || "Standard"}</span>,
          },
          {
            header: "Status",
            key: "isActive",
            render: () => <span style={{ color: "#000", fontWeight: 400 }}>Active</span>,
          },
          {
            header: "Actions",
            key: "actions",
            render: (t) => (
              <button 
                className={styles.deleteBtnTable}
                onClick={() => {
                  if (window.confirm("Remove this tier?")) {
                    removeTierMutation.mutate(t.tierId);
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            ),
          },
        ]}
        data={mappedTiers}
      />

      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Tiers">
          {isLoading ? (
            <div className={styles.loaderWrapper}><Loader2 className="gx-spin" /></div>
          ) : (
            <div className={styles.selectionModalBody}>
              <div className={styles.searchBox}>
                <Search size={18} color="#707eae" />
                <input type="text" placeholder="Search tiers..." value={tierSearch} onChange={(e) => setTierSearch(e.target.value)} className={styles.priceInput} />
              </div>
              <div className={styles.optionsListGrid}>
                {allTiersList
                  .filter((tier) =>
                    (tier.name || tier.tierName || "")
                      .toLowerCase()
                      .includes(tierSearch.toLowerCase()))
                  .map((tier) => {
                    const tId = findId(tier);
                    const isAlreadyMapped = mappedTiers.some(mt => mt.tierId === tId);
                    if (isAlreadyMapped) return null;
                    const isSelected = selectedTierIds.includes(tId);
                    return (
                      <div
                        key={tId}
                        className={`${styles.selectionCard} ${isSelected ? styles.selectionCardActive : ""}`}
                        onClick={(e) => { e.stopPropagation(); handleToggleTierSelection(tId); }}
                        style={{
                          cursor: isSelected ? "default" : "pointer",
                          background: isSelected ? "#f0f9ff" : "transparent",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "2px",
                        }}
                      >
                        <span style={{ fontSize: "13px", color: isSelected ? "#1089cb" : "#1e293b", fontWeight: isSelected ? 600 : 400 }}>
                          {tier.name || tier.tierName}
                        </span>
                        {isSelected && <Check size={14} color="#1089cb" />}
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
                  onClick={handleAddTiers}
                  disabled={addTiersMutation.isLoading || selectedTierIds.length === 0}
                >
                  {addTiersMutation.isLoading ? "Adding..." : `Add ${selectedTierIds.length} Tiers`}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};

export default PackageTiers;
