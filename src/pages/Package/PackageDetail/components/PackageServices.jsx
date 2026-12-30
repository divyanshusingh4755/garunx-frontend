import { usePermission } from "../../../../hooks/usePermission";
import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Search, Trash2, Loader2, X, Plus, Pencil } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import { fetchServices } from "../../../../services/serviceServices";
import {
  bulkSavePackageTierMap,
  fetchPackageServicesByTier,
} from "../../../../services/packageServices";
import { fetchAllTiersForSelection } from "../../../../services/tierServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  const val = obj._id || obj.id || obj.serviceId || obj.tierId || obj.locationId || obj;

  if (!val) return null;
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    if (val.$oid) return String(val.$oid);
    if (typeof val.toString === "function") {
      const str = val.toString();
      if (str && str !== "[object Object]") return str;
    }
  }
  return String(val);
};

const resolveTierId = (t, allTiersList) => {
  const id = findId(t) || t?.tierId;

  let searchName = "";
  if (typeof t === "string") searchName = t;
  else if (t && (t.name || t.tierName || t.tierReference))
    searchName = t.name || t.tierName || t.tierReference;

  if (!id && !searchName) return null;

  // If it's already a valid hex ID, return it
  if (id && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) return id;

  // Otherwise, try to find the actual tier object in allTiersList by name (case-insensitive)
  const normalizedSearch = searchName
    ? String(searchName).toLowerCase()
    : id
      ? String(id).toLowerCase()
      : "";

  const found = allTiersList?.find(
    (at) =>
      (at.name || "").toLowerCase() === normalizedSearch ||
      (at.tierName || "").toLowerCase() === normalizedSearch ||
      (at.tierReference || "").toLowerCase() === normalizedSearch ||
      (at.tierReference || "").toLowerCase() === normalizedSearch.replace(/\s+/g, "_"),
  );

  return findId(found) || id || searchName;
};

const extractServices = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.services)) return res.services;
  return [];
};

const PackageServices = ({ pkg }) => {
  const { canAccess } = usePermission();
  const queryClient = useQueryClient();
  const pkgId = findId(pkg);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTierIds, setSelectedTierIds] = useState([]); // [tierId]
  const [tempServices, setTempServices] = useState([]); // [{ serviceId, name, isRequired }]
  const [existingServices, setExistingServices] = useState([]); // services already mapped to this tier

  // --- 📡 FETCH DATA ---
  const { data: allTiersRes } = useQuery({
    queryKey: ["tiers", "selection"],
    queryFn: fetchAllTiersForSelection,
    staleTime: 60 * 1000,
  });
  const allTiersList = useMemo(() => allTiersRes?.data || allTiersRes || [], [allTiersRes]);

  const { data: allServicesRes } = useQuery({
    queryKey: ["allServicesForSelection"],
    queryFn: () => fetchServices({ isActive: true }),
  });
  const allServicesList = useMemo(() => {
    const raw = allServicesRes?.services || allServicesRes?.data || allServicesRes;
    return Array.isArray(raw) ? raw : [];
  }, [allServicesRes]);

  // Fetch mapped services across all mapped tiers of this package
  const { data: allMappingsRes, isLoading: isFetchingAllMappings } = useQuery({
    queryKey: ["packageTierMappings", pkgId, pkg.tiers, allTiersList],
    queryFn: async () => {
      if (!pkg.tiers || pkg.tiers.length === 0 || !allTiersList || allTiersList.length === 0) {
        return [];
      }
      const promises = pkg.tiers.map((t) => {
        const tId = resolveTierId(t, allTiersList);
        return fetchPackageServicesByTier(pkgId, tId).catch(() => []);
      });
      const results = await Promise.all(promises);

      // Flatten results and inject tierId & tierName
      return results.flatMap((services, idx) => {
        const tier = pkg.tiers[idx];
        const tId = resolveTierId(tier, allTiersList);
        const list = extractServices(services);
        return list.map((s) => ({
          ...s,
          tierId: tId,
          tierName: tier.name || tier.tierName || "Tier",
        }));
      });
    },
    enabled: !!pkgId && pkg.tiers?.length > 0 && allTiersList?.length > 0,
  });
  const allMappedServices = useMemo(() => allMappingsRes || [], [allMappingsRes]);

  // --- 🧬 MUTATIONS ---
  const bulkSaveMutation = useMutation({
    mutationFn: (payload) => {
      if (!canAccess("package_tier_map.upsert")) throw new Error("Access denied");
      return bulkSavePackageTierMap(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["packageTierMappings", pkgId] });
      setIsModalOpen(false);
      setTempServices([]);
      setSelectedTierIds([]);
      setExistingServices([]);
    },
  });

  // --- ⚙️ EVENT HANDLERS ---
  const handleOpenAddModal = () => {
    if (!canAccess("package_tier_map.upsert")) {
      toast.error("Access denied");
      return;
    }
    setTempServices([]);
    setExistingServices([]);
    setSelectedTierIds([]);
    setIsModalOpen(true);
  };

  const handleTierChange = async (e) => {
    const tId = e.target.value;
    setSelectedTierIds([tId]);
    if (tId) {
      try {
        const existing = await fetchPackageServicesByTier(pkgId, tId);
        setExistingServices(extractServices(existing));
        setTempServices([
          {
            serviceId: "",
            name: "",
            isRequired: true,
            isRelatable: false,
          },
        ]);
      } catch (err) {
        console.error("Failed to fetch existing mappings:", err);
        setExistingServices([]);
        setTempServices([
          {
            serviceId: "",
            name: "",
            isRequired: true,
            isRelated: false,
          },
        ]);
      }
    } else {
      setTempServices([]);
    }
  };

  const handleAddAnotherRow = () => {
    setTempServices([
      ...tempServices,
      {
        serviceId: "",
        name: "",
        isRequired: true,
        isRelated: false,
      },
    ]);
  };

  const handleSave = () => {
    if (!canAccess("package_tier_map.upsert")) {
      toast.error("Access denied");
      return;
    }
    if (!selectedTierIds[0]) {
      toast.error("Please select a Tier first.");
      return;
    }
    const tId = selectedTierIds[0];

    // Validate rows
    const invalid = tempServices.some((s) => !s.serviceId);
    if (invalid) {
      toast.error("Please select a service for all rows.");
      return;
    }

    // Combine existing with newly mapped temp services
    const mappedList = [
      ...existingServices.map((e) => ({
        serviceId: findId(e.serviceId) || findId(e),
        name: e.name || "",
        isRequired: e.isRequired === true,
        isRelated: e.isRelated === true,
      })),
      ...tempServices.map((t) => ({
        serviceId: t.serviceId,
        name: t.name || "",
        isRequired: t.isRequired === true,
        isRelated: t.isRelated === true,
      })),
    ];

    const payload = {
      packageId: pkgId,
      tierId: tId,
      services: mappedList,
    };

    bulkSaveMutation.mutate({ payload, isDelete: false });
  };

  const handleEdit = async (row) => {
    if (!canAccess("package_tier_map.upsert")) {
      toast.error("Access denied");
      return;
    }
    const tId = resolveTierId(row.tierId, allTiersList);
    setSelectedTierIds([tId]);

    try {
      const existing = await fetchPackageServicesByTier(pkgId, tId);
      const existingArr = extractServices(existing);
      const serviceIdToEdit = findId(row.serviceId) || findId(row);

      // Keep other mapped services in existingServices so they are not lost
      setExistingServices(
        existingArr.filter((e) => {
          const eId = findId(e.serviceId) || findId(e);
          return String(eId) !== String(serviceIdToEdit);
        }),
      );

      const editingService = existingArr.find((e) => {
        const eId = findId(e.serviceId) || findId(e);
        return String(eId) === String(serviceIdToEdit);
      });

      if (editingService) {
        setTempServices([
          {
            serviceId: findId(editingService.serviceId) || findId(editingService),
            name: editingService.name || "",
            isRequired: editingService.isRequired === true,
            isRelated: editingService.isRelated === true,
          },
        ]);
      } else {
        setTempServices([]);
      }

      setIsModalOpen(true);
    } catch {
      toast.error("Failed to load mapping data");
    }
  };

  const handleDelete = async (row) => {
    if (!canAccess("package_tier_map.upsert")) {
      toast.error("Access denied");
      return;
    }
    if (!window.confirm("Remove this service mapping from the tier?")) return;

    try {
      const actualTierId = resolveTierId(row.tierId, allTiersList);
      const currentTierServices = allMappedServices.filter((s) => s.tierId === row.tierId);
      const serviceIdToRemove = findId(row.serviceId) || findId(row);

      // Filter out the deleted service mapping
      const filtered = currentTierServices.filter((e) => {
        const existingServiceId = findId(e.serviceId) || findId(e);
        return String(existingServiceId) !== String(serviceIdToRemove);
      });

      if (filtered.length === 0) {
        toast.error("Removing the final mapping is not supported by the current API.");
        return;
      }

      const payload = {
        packageId: pkgId,
        tierId: actualTierId,
        services: filtered.map((e) => ({
          serviceId: findId(e.serviceId) || findId(e),
          name: e.name || "",
          isRequired: e.isRequired === true,
          isRelated: e.isRelated === true,
        })),
      };

      bulkSaveMutation.mutate({ payload, isDelete: true });
    } catch {
      toast.error("Failed to remove service mapping");
    }
  };

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Package Services</h3>
        <button
          disabled={!canAccess("package_tier_map.upsert")}
          className={styles.addNewBtn}
          onClick={handleOpenAddModal}
        >
          <PlusCircle size={16} /> Map Service
        </button>
      </div>

      <Table
        loading={isFetchingAllMappings}
        columns={[
          {
            header: "Tier",
            key: "tierName",
            render: (s) => s.tierName,
          },
          {
            header: "Service",
            key: "name",
            render: (s) => (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ fontWeight: 600, color: "#1e293b" }}>{s.name}</span>
                {s.isRequired && (
                  <span
                    style={{
                      fontSize: "10px",
                      color: "#ef4444",
                      background: "#fef2f2",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      border: "1px solid #fecaca",
                    }}
                  >
                    Required
                  </span>
                )}
                {s.isRelated && (
                  <span
                    style={{
                      fontSize: "10px",
                      color: "#eab308",
                      background: "#fefce8",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      border: "1px solid #fef08a",
                      marginLeft: "4px",
                    }}
                  >
                    Related
                  </span>
                )}
              </div>
            ),
          },
          {
            header: "Actions",
            key: "actions",
            render: (s) => (
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  disabled={!canAccess("package_tier_map.upsert")}
                  style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
                  title="Edit Mapping"
                  onClick={() => handleEdit(s)}
                >
                  <Pencil size={16} color="#1089cb" />
                </button>
                <button
                  disabled={!canAccess("package_tier_map.upsert")}
                  className={styles.deleteBtnTable}
                  title="Remove Mapping"
                  onClick={() => handleDelete(s)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ),
          },
        ]}
        data={allMappedServices}
      />

      {canAccess("package_tier_map.upsert") && isModalOpen && (
        <Modal isOpen={true} onClose={() => setIsModalOpen(false)} title="MAP SERVICES TO TIER">
          <div className={styles.modalContent} style={{ maxWidth: "950px" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "20px",
                marginBottom: "24px",
                background: "#f4f7fe",
                padding: "16px",
                borderRadius: "12px",
              }}
            >
              <div>
                <label className={styles.fieldLabel}>SELECT TIER *</label>
                <select
                  className={styles.priceInput}
                  style={{ width: "100%" }}
                  value={selectedTierIds[0] || ""}
                  onChange={handleTierChange}
                >
                  <option value="">Choose Tier...</option>
                  {pkg.tiers?.map((t) => {
                    const tId = findId(t);
                    const actualId = resolveTierId(t, allTiersList);
                    return (
                      <option key={tId} value={actualId}>
                        {t.name || t.tierName || t}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button
                  className={styles.addNewBtn}
                  style={{
                    background: "#1089cb",
                    color: "#fff",
                    border: "none",
                    padding: "6px 12px",
                    fontSize: "12px",
                  }}
                  disabled={!selectedTierIds[0]}
                  onClick={handleAddAnotherRow}
                >
                  <Plus size={14} /> Add Another Service
                </button>
              </div>
            </div>

            <div className={styles.componentList}>
              {tempServices.map((row, idx) => (
                <div key={idx} className={styles.componentFormCard}>
                  <div
                    style={{
                      display: "flex",
                      gap: "16px",
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <label className={styles.fieldLabel}>Select Service</label>
                      <select
                        className={styles.priceInput}
                        style={{ width: "100%" }}
                        value={row.serviceId}
                        onChange={(e) => {
                          const selected = allServicesList.find(
                            (s) => findId(s) === e.target.value,
                          );
                          const newServices = [...tempServices];
                          newServices[idx] = {
                            ...newServices[idx],
                            serviceId: e.target.value,
                            name: selected?.name || "",
                          };
                          setTempServices(newServices);
                        }}
                      >
                        <option value="">Choose...</option>
                        {allServicesList
                          .filter((service) => {
                            const sId = findId(service);

                            // Only show services mapped to the currently selected tier
                            if (selectedTierIds[0]) {
                              const serviceTiers = service.tiers || [];
                              const selectedIdStr = String(selectedTierIds[0]);

                              // Resolve the selected tier ID to its name just in case
                              const selTierObj = allTiersList.find(
                                (at) => String(findId(at)) === selectedIdStr,
                              );
                              const selTierName = selTierObj
                                ? selTierObj.name || selTierObj.tierName
                                : selectedIdStr;

                              const isMappedToTier = serviceTiers.some((t) => {
                                const stId = findId(t) || t?.tierId;
                                if (String(stId) === selectedIdStr) return true;

                                const stName =
                                  typeof t === "string"
                                    ? t
                                    : t?.name || t?.tierName || t?.tierReference;
                                if (
                                  stName &&
                                  selTierName &&
                                  String(stName).toLowerCase() === String(selTierName).toLowerCase()
                                )
                                  return true;

                                return false;
                              });

                              if (!isMappedToTier) return false;
                            }

                            // Hide services that are already mapped in this tier (both existing and current temp rows)
                            if (
                              existingServices.some((es) => {
                                const esId = findId(es.serviceId) || findId(es);
                                return String(esId) === String(sId);
                              })
                            )
                              return false;
                            if (
                              tempServices.some(
                                (ts, i) => i !== idx && String(ts.serviceId) === String(sId),
                              )
                            )
                              return false;
                            return true;
                          })
                          .map((service) => (
                            <option key={findId(service)} value={findId(service)}>
                              {service.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div style={{ width: "220px" }}>
                      <label className={styles.fieldLabel}>Display Name</label>
                      <input
                        className={styles.priceInput}
                        style={{ width: "100%" }}
                        value={row.name}
                        onChange={(e) => {
                          const newServices = [...tempServices];
                          newServices[idx].name = e.target.value;
                          setTempServices(newServices);
                        }}
                      />
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "16px",
                        marginTop: "30px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          type="checkbox"
                          id={`req-${idx}`}
                          checked={row.isRequired}
                          onChange={(e) => {
                            const newServices = [...tempServices];
                            newServices[idx].isRequired = e.target.checked;
                            if (e.target.checked) newServices[idx].isRelated = false;
                            setTempServices(newServices);
                          }}
                        />
                        <label
                          htmlFor={`req-${idx}`}
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Is Required
                        </label>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <input
                          type="checkbox"
                          id={`rel-${idx}`}
                          checked={row.isRelated || false}
                          onChange={(e) => {
                            const newServices = [...tempServices];
                            newServices[idx].isRelated = e.target.checked;
                            if (e.target.checked) newServices[idx].isRequired = false;
                            setTempServices(newServices);
                          }}
                        />
                        <label
                          htmlFor={`rel-${idx}`}
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Is Related
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.modalFooterActions}>
              <button className={styles.modalCancelBtn} onClick={() => setIsModalOpen(false)}>
                Cancel
              </button>
              <button
                className={styles.addNewBtn}
                onClick={handleSave}
                disabled={bulkSaveMutation.isPending || tempServices.length === 0}
              >
                {bulkSaveMutation.isPending ? (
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

export default PackageServices;
