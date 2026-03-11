import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchLocations,
  removeLocation,
} from "../../services/locationServices";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Loader2,
  Download,
  Filter,
  X,
  Settings2,
  Trash2,
} from "lucide-react";
import Table from "../../components/UI/Table/Table";
import AddLocation from "./Location";
import styles from "./locationList.module.css";

const MASTER_COLUMN_CONFIGS = {
  name: { header: "Name", key: "name", sortable: true },
  _id: { header: "ID", key: "_id" },
  fullAddress: { header: "Address", key: "fullAddress" },
  pincode: { header: "Pincode", key: "pincode" },
  city: { header: "City", key: "city" },
  state: { header: "State", key: "state" },
  createdAt: { header: "Date", key: "createdAt" },
};

const LocationList = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showColManager, setShowColManager] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [visibleKeys, setVisibleKeys] = useState([
    "name",
    "_id",
    "fullAddress",
    "pincode",
  ]);

  const {
    data: locations = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["locations"],
    queryFn: async () => {
      const res = await fetchLocations();
      return res.data || res;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => removeLocation(id),
    onSuccess: () => queryClient.invalidateQueries(["locations"]),
  });

  const allAvailableKeys = useMemo(() => {
    if (!locations.length) return Object.keys(MASTER_COLUMN_CONFIGS);
    return Object.keys(locations[0]).filter(
      (key) => typeof locations[0][key] !== "object" || key === "_id",
    );
  }, [locations]);

  const dynamicColumns = useMemo(() => {
    const cols = visibleKeys.map((key) => {
      const config = {
        ...(MASTER_COLUMN_CONFIGS[key] || { header: key.toUpperCase(), key }),
      };

      if (key === "name") {
        config.render = (row) => (
          <span
            className={styles.locationNameLink}
            onClick={() => navigate(`/location/${row._id?.$oid || row._id}`)}
          >
            {row.name || "N/A"}
          </span>
        );
      } else if (key === "_id") {
        config.render = (row) => {
          const idStr = row._id?.$oid || row._id?.toString() || "";
          return (
            <span className={styles.idText}>
              {idStr.slice(-5).toUpperCase()}
            </span>
          );
        };
      } else if (key === "fullAddress") {
        config.render = (row) => (
          <span className={styles.addressText}>
            {row.fullAddress || row.address || "N/A"}
          </span>
        );
      } else if (key === "createdAt") {
        config.render = (row) => (
          <span>{new Date(row.createdAt).toLocaleDateString()}</span>
        );
      }
      return config;
    });

    cols.push({
      header: "Actions",
      render: (row) => (
        <button
          className={styles.deleteActionBtn}
          onClick={() => {
            if (window.confirm("Delete this location?"))
              deleteMutation.mutate(row._id?.$oid || row._id);
          }}
        >
          <Trash2 size={18} color="#ee5d50" />
        </button>
      ),
    });
    return cols;
  }, [visibleKeys, locations, navigate, deleteMutation]);

  if (isLoading)
    return (
      <div className={styles.loaderWrapper}>
        <Loader2 className={styles.spin} size={40} />
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.tableCard}>
        <div className={styles.tableHeaderSection}>
          <h2 className={styles.tableTitle}>Locations</h2>
          <div className={styles.rightActions}>
            <button className={styles.ghostBtn}>
              <Filter size={12} /> Filter
            </button>
            <button className={styles.ghostBtn}>
              <Download size={12} /> Export
            </button>

            <div className={styles.columnManagerWrapper}>
              <button
                className={styles.ghostBtn}
                onClick={() => setShowColManager(!showColManager)}
              >
                <Settings2 size={12} /> Settings
              </button>
              {showColManager && (
                <div className={styles.colDropdown}>
                  <div className={styles.dropdownHeader}>
                    <span>Manage Columns</span>
                    <X
                      size={12}
                      className={styles.closeIcon}
                      onClick={() => setShowColManager(false)}
                    />
                  </div>
                  <div className={styles.optionsList}>
                    {allAvailableKeys.map((key) => (
                      <label key={key} className={styles.colOption}>
                        <input
                          type="checkbox"
                          checked={visibleKeys.includes(key)}
                          onChange={() =>
                            setVisibleKeys((prev) =>
                              prev.includes(key)
                                ? prev.filter((k) => k !== key)
                                : [...prev, key],
                            )
                          }
                        />
                        {key
                          .replace(/([A-Z])/g, " $1")
                          .replace(/^./, (str) => str.toUpperCase())}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              className={styles.primaryBtn}
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={12} /> Add New Location
            </button>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>All</span>
          {/* <span>Locations</span> */}
          {/* <span>Location Head</span> */}
        </div>

        <div className={styles.responsiveTable}>
          <Table
            columns={dynamicColumns}
            data={locations}
            sortConfig={sortConfig}
            onSort={(key) =>
              setSortConfig({
                key,
                direction: sortConfig.direction === "asc" ? "desc" : "asc",
              })
            }
          />
        </div>
      </div>

      {isModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              {/* <h3 className={styles.modalTitleText}>Add New Location</h3> */}
              <button
                className={styles.closeBtn}
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.modalBody}>
              <AddLocation
                onClose={() => {
                  setIsModalOpen(false);
                  refetch();
                }}
                isPopup={true}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationList;
