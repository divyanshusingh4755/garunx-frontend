import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlusCircle, Layers, Search, Trash2, Loader2, X } from "lucide-react";
import Modal from "../../../../components/UI/Modal/Modal";
import Table from "../../../../components/UI/Table/Table";
import { fetchServices } from "../../../../services/serviceServices";
import { updatePackage } from "../../../../services/packageServices";
import styles from "../../packageDetail.module.css";
import { toast } from "react-hot-toast";

const findId = (obj) => {
  if (!obj) return null;
  if (typeof obj === "string") return obj;
  if (typeof obj === "object" && obj.$oid) return obj.$oid;
  return obj._id || obj.id;
};

const PackageServices = ({ pkg }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);

  // Mapped services
  const mappedServices = pkg.services || [];

  const { data: allServicesRes, isLoading } = useQuery({
    queryKey: ["allServicesForSelection"],
    queryFn: () => fetchServices({ isActive: true })
  });
  
  const allServicesList = useMemo(() => {
    const raw = allServicesRes?.services || allServicesRes?.data || allServicesRes;
    return Array.isArray(raw) ? raw : [];
  }, [allServicesRes]);

  const addServicesMutation = useMutation({
    mutationFn: async (serviceIds) => {
        const currentServices = pkg.services || [];
        const newServices = [...currentServices];
        
        serviceIds.forEach((id, index) => {
            if(!newServices.some(s => s.serviceId === id)) {
                newServices.push({ serviceId: id, displayOrder: currentServices.length + index + 1 });
            }
        });

        return updatePackage(pkg._id || pkg.id, { services: newServices });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      setIsModalOpen(false);
      setSelectedServiceIds([]);
      toast.success("Services added!");
    }
  });

  const removeServiceMutation = useMutation({
    mutationFn: async (serviceId) => {
        const currentServices = pkg.services || [];
        const newServices = currentServices.filter(s => s.serviceId !== serviceId);
        return updatePackage(pkg._id || pkg.id, { services: newServices });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["packageDetail", pkg._id || pkg.id]);
      toast.success("Service removed!");
    }
  });

  const handleToggleServiceSelection = (serviceId) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((i) => i !== serviceId) : [...prev, serviceId]
    );
  };

  const handleAddServices = () => {
    if (selectedServiceIds.length === 0) return toast.error("Select at least one service");
    addServicesMutation.mutate(selectedServiceIds);
  };

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.subSectionHeader}>
        <h3 className={styles.subSectionTitle}>Package Services</h3>
        <button className={styles.addNewBtn} onClick={() => setIsModalOpen(true)}>
          <PlusCircle size={16} /> Add Service
        </button>
      </div>

      <Table
        columns={[
          {
            header: "Service Name",
            key: "name",
            render: (sm) => {
               const sObj = allServicesList.find(s => findId(s) === sm.serviceId);
               return sObj?.name || "Unknown Service";
            },
          },
          {
            header: "Display Order",
            key: "displayOrder",
            render: (sm) => sm.displayOrder,
          },
          {
            header: "Actions",
            key: "actions",
            render: (sm) => (
              <button 
                className={styles.deleteBtnTable}
                onClick={() => {
                  if (window.confirm("Remove this service?")) {
                    removeServiceMutation.mutate(sm.serviceId);
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            ),
          },
        ]}
        data={mappedServices}
      />

      {isModalOpen && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Services">
          {isLoading ? (
            <div className={styles.loaderWrapper}><Loader2 className="gx-spin" /></div>
          ) : (
            <div className={styles.selectionModalBody}>
              <div className={styles.searchBox}>
                <Search size={18} color="#707eae" />
                <input type="text" placeholder="Search services..." />
              </div>
              <div className={styles.optionsListGrid}>
                {allServicesList.map((service) => {
                  const sId = findId(service);
                  const isSelected = selectedServiceIds.includes(sId);
                  const isAlreadyMapped = mappedServices.some(ms => ms.serviceId === sId);
                  if (isAlreadyMapped) return null;

                  return (
                    <div 
                      key={sId}
                      className={`${styles.optionCard} ${isSelected ? styles.optionCardSelected : ""}`}
                      onClick={() => handleToggleServiceSelection(sId)}
                    >
                      <span>{service.name}</span>
                    </div>
                  );
                })}
              </div>
              <div className={styles.modalFooterActions}>
                <button className="gx-btn-neutral" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button 
                  className="gx-btn-primary" 
                  onClick={handleAddServices}
                  disabled={addServicesMutation.isLoading || selectedServiceIds.length === 0}
                >
                  {addServicesMutation.isLoading ? "Adding..." : `Add ${selectedServiceIds.length} Services`}
                </button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};

export default PackageServices;
