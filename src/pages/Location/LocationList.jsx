import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchLocations } from "../../services/locationServices";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Loader2,
  Download,
  Filter,
  Search,
  ArrowUpDown,
  X,
} from "lucide-react";
import Table from "../../components/UI/Table/Table";
import AddLocation from "./Location";
import styles from "./locationList.module.css";

const LocationList = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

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

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc")
      direction = "desc";
    setSortConfig({ key, direction });
  };

  const sortedLocations = useMemo(() => {
    let sortableItems = Array.isArray(locations) ? [...locations] : [];
    if (searchTerm) {
      sortableItems = sortableItems.filter(
        (loc) =>
          loc.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          loc.city?.toLowerCase().includes(searchTerm.toLowerCase()),
      );
    }
    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        const aValue = a[sortConfig.key] || "";
        const bValue = b[sortConfig.key] || "";
        if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }
    return sortableItems;
  }, [locations, sortConfig, searchTerm]);

  const columns = [
    {
      header: (
        <div className={styles.sortHeader} onClick={() => handleSort("name")}>
          Name <ArrowUpDown size={14} />
        </div>
      ),
      render: (row) => (
        <span
          className={styles.locationNameLink}
          onClick={() => navigate(`/location/${row._id}`)}
        >
          {row.name || "N/A"}
        </span>
      ),
    },
    {
      header: "ID",
      render: (row) => (
        <span className={styles.idText}>
          {row._id?.slice(-5).toUpperCase() || "ID000"}
        </span>
      ),
    },
    {
      header: "Full Address",
      render: (row) => (
        <span className={styles.addressText}>
          {row.fullAddress || row.address || `${row.city}, ${row.state}`}
        </span>
      ),
    },
    { header: "Pincode", key: "pincode" },
    {
      header: "Onboarding Date",
      render: (row) => (
        <span>
          {new Date(row.createdAt || Date.now()).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </span>
      ),
    },
  ];

  if (isLoading)
    return (
      <div className={styles.loaderWrapper}>
        <Loader2 className={styles.spin} size={40} />
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.tableCard}>
        {/* Header with uniform buttons */}
        <div className={styles.tableHeaderSection}>
          <h2 className={styles.tableTitle}>Locations</h2>
          <div className={styles.rightActions}>
            <div className={styles.searchWrapper}>
              <Search size={16} className={styles.searchIcon} />
              <input
                type="text"
                placeholder="Search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button className={styles.ghostBtn}>
              <Filter size={16} /> Filter
            </button>
            <button className={styles.ghostBtn}>
              <Download size={16} /> Export
            </button>
            <button
              className={styles.ghostBtn}
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={16} /> Add New Location
            </button>
          </div>
        </div>

        <div className={styles.tabNav}>
          <span className={styles.activeTab}>All</span>
          <span>Locations</span>
          <span>Location Head</span>
        </div>

        <div className={styles.responsiveTable}>
          <Table columns={columns} data={sortedLocations} />
        </div>
      </div>

      {/* Popup Modal */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <button
              className={styles.closeBtn}
              onClick={() => setIsModalOpen(false)}
            >
              <X size={20} />
            </button>
            <AddLocation
              onClose={() => {
                setIsModalOpen(false);
                refetch();
              }}
              isPopup={true}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationList;
