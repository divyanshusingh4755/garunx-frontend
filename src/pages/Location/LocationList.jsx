import React, { useEffect, useState, useCallback } from "react";
import {
  fetchLocations,
  removeLocation,
  updateLocation,
  uploadLocationImage,
} from "../../services/locationServices";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { Edit, Trash2, Plus, Loader2, Camera, MapPin } from "lucide-react";
import Table from "../../components/UI/Table/Table";
import Modal from "../../components/UI/Modal/Modal";
import styles from "./locationList.module.css";

const LocationList = () => {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const navigate = useNavigate();

  // Load Data function wrapped in useCallback for performance
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchLocations();
      setLocations(res.data || res);
    } catch {
      toast.error("Failed to load locations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Delete
  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this location?")) {
      try {
        await removeLocation(id);
        toast.success("Location deleted successfully");
        loadData();
      } catch {
        toast.error("Error deleting location");
      }
    }
  };

  // Open Edit Modal
  const handleEditOpen = (location) => {
    setSelectedLocation({ ...location });
    setIsModalOpen(true);
  };

  // Handle Image Upload within Modal
  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const tId = toast.loading("Uploading new image...");
    try {
      const res = await uploadLocationImage(file);
      const newImageUrl = res.url || res.data?.url;

      setSelectedLocation((prev) => ({
        ...prev,
        image: newImageUrl,
      }));
      toast.success("Image uploaded successfully", { id: tId });
    } catch {
      toast.error("Image upload failed", { id: tId });
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await updateLocation(selectedLocation._id, selectedLocation);

      toast.success("Location updated successfully");
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setIsUpdating(false);
    }
  };

  const columns = [
    {
      header: "Image",
      render: (row) => (
        <img src={row.image} alt="location" className={styles.tableImg} />
      ),
    },
    { header: "Location Name", key: "name" },
    { header: "City", key: "city" },
    { header: "State", key: "state" },
    {
      header: "Actions",
      render: (row) => (
        <div className={styles.actionButtons}>
          <button
            className={styles.editBtn}
            onClick={() => handleEditOpen(row)}
            title="Edit Location"
          >
            <Edit size={18} />
          </button>
          <button
            className={styles.deleteBtn}
            onClick={() => handleDelete(row._id)}
            title="Delete Location"
          >
            <Trash2 size={18} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <div className={styles.iconCircle}>
            <MapPin size={22} color="#4318ff" />
          </div>
          <div>
            <h1>Location Management</h1>
            <p>View and manage all service locations</p>
          </div>
        </div>
        <button
          className={styles.addBtn}
          onClick={() => navigate("/add-location")}
        >
          <Plus size={18} /> Add New Location
        </button>
      </div>

      {loading ? (
        <div className={styles.loaderWrapper}>
          <Loader2 className={styles.spin} size={40} />
          <p>Fetching locations...</p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <Table columns={columns} data={locations} />
        </div>
      )}

      {/* Global Modal for Editing */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Update Location Details"
      >
        {selectedLocation && (
          <form onSubmit={handleUpdate} className={styles.editForm}>
            <div className={styles.imageUploadSection}>
              <div className={styles.previewWrapper}>
                <img
                  src={selectedLocation.image}
                  alt="preview"
                  className={styles.previewImg}
                />
                <label className={styles.uploadLabel}>
                  <Camera size={16} />
                  <input
                    type="file"
                    hidden
                    onChange={handleImageChange}
                    accept="image/*"
                  />
                </label>
              </div>
              <p>Click camera to change photo</p>
            </div>

            <div className={styles.inputGroup}>
              <label>Location Name</label>
              <input
                type="text"
                value={selectedLocation.name}
                placeholder="Enter location name"
                onChange={(e) =>
                  setSelectedLocation({
                    ...selectedLocation,
                    name: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className={styles.row}>
              <div className={styles.inputGroup}>
                <label>City</label>
                <input
                  type="text"
                  value={selectedLocation.city}
                  placeholder="City"
                  onChange={(e) =>
                    setSelectedLocation({
                      ...selectedLocation,
                      city: e.target.value,
                    })
                  }
                />
              </div>
              <div className={styles.inputGroup}>
                <label>State</label>
                <input
                  type="text"
                  value={selectedLocation.state}
                  placeholder="State"
                  onChange={(e) =>
                    setSelectedLocation({
                      ...selectedLocation,
                      state: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className={styles.inputGroup}>
              <label>Pincode</label>
              <input
                type="number"
                value={selectedLocation.pincode}
                placeholder="Enter 6-digit pincode"
                onChange={(e) =>
                  setSelectedLocation({
                    ...selectedLocation,
                    pincode: e.target.value,
                  })
                }
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => setIsModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdating}
                className={styles.submitBtn}
              >
                {isUpdating ? (
                  <Loader2 className={styles.spin} size={18} />
                ) : (
                  "Save Changes"
                )}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default LocationList;
