import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, ShieldCheck, Activity, Calendar, ChevronDown } from "lucide-react";
import { createCoupon, updateCoupon } from "../../services/couponServices";
import { fetchServices } from "../../services/serviceServices";
import { fetchPackages } from "../../services/packageServices";
import styles from "./coupon.module.css";
import { toast } from "react-hot-toast";

const CouponForm = ({ editData, onClose, onSuccess }) => {
  const queryClient = useQueryClient();

  const { data: servicesData } = useQuery({
    queryKey: ["services", "active"],
    queryFn: () => fetchServices({ limit: 100 }),
  });

  const { data: packagesData } = useQuery({
    queryKey: ["packages", "active"],
    queryFn: () => fetchPackages({ limit: 100 }),
  });

  const servicesList = (
    Array.isArray(servicesData) ? servicesData : servicesData?.data || []
  ).filter((s) => s.isActive !== false);
  const packagesList = (
    Array.isArray(packagesData) ? packagesData : packagesData?.data || []
  ).filter((p) => p.isActive !== false);

  const formatDateForInput = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    // Format to YYYY-MM-DDThh:mm
    return date.toISOString().slice(0, 16);
  };

  const [formData, setFormData] = useState({
    name: editData?.name || "",
    couponCode: editData?.couponCode || "",
    applicableOn: editData?.applicableOn || "SERVICE",
    services: editData?.services || [],
    packages: editData?.packages || [],
    discount: editData?.discount || "",
    discountType: editData?.discountType || "PERCENTAGE",
    usageLimit: editData?.usageLimit || "",
    validFrom: formatDateForInput(editData?.validFrom),
    validTill: formatDateForInput(editData?.validTill),
    minOrderAmount: editData?.minOrderAmount || "",
    maxDiscountAmount: editData?.maxDiscountAmount || "",
    isFirstOrderOnly: editData?.isFirstOrderOnly || false,
    isActive: editData?.isActive !== undefined ? editData.isActive : true,
  });

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: (data) => {
      // Ensure date format is iso string before sending
      const payload = {
        ...data,
        validFrom: new Date(data.validFrom).toISOString(),
        validTill: new Date(data.validTill).toISOString(),
      };
      if (payload.discountType === "FIXED") {
        delete payload.maxDiscountAmount;
      }

      if (payload.applicableOn !== "SERVICE") {
        delete payload.services;
      }

      if (payload.applicableOn !== "PACKAGE") {
        delete payload.packages;
      }

      if (editData?._id) {
        delete payload.isActive;
        delete payload.version;
        delete payload.usedCount;
        delete payload._id;
        delete payload.__v;
        delete payload.createdAt;
        delete payload.updatedAt;
      }

      return editData?._id ? updateCoupon(editData._id, payload) : createCoupon(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    },
  });

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    let parsedValue = value;

    if (type === "number") {
      parsedValue = value === "" ? "" : Number(value);
    } else if (value === "true" || value === "false") {
      parsedValue = value === "true";
    }

    if (name === "discount" && formData.discountType === "PERCENTAGE" && parsedValue > 100) return;
    if (name === "discountType" && value === "PERCENTAGE" && formData.discount > 100) {
      setFormData((prev) => ({ ...prev, discountType: value, discount: 100 }));
      return;
    }

    setFormData((prev) => {
      const updated = { ...prev, [name]: parsedValue };
      if (name === "name") {
        updated.couponCode = value.toUpperCase().replace(/\s+/g, "");
      }
      if (name === "applicableOn") {
        setIsDropdownOpen(false);
      }
      return updated;
    });
  };

  const handleCheckboxToggle = (value, field) => {
    setFormData((prev) => {
      const currentSelections = prev[field] || [];
      if (currentSelections.includes(value)) {
        return { ...prev, [field]: currentSelections.filter((v) => v !== value) };
      } else {
        return { ...prev, [field]: [...currentSelections, value] };
      }
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return toast.error("Coupon name is required");
    if (!formData.couponCode.trim()) return toast.error("Coupon code is required");
    if (!formData.validFrom) return toast.error("Valid From date is required");
    if (!formData.validTill) return toast.error("Valid Till date is required");

    if (new Date(formData.validFrom) > new Date(formData.validTill)) {
      return toast.error("Valid Till must be after Valid From date");
    }

    if (formData.applicableOn === "SERVICE" && formData.services.length === 0) {
      return toast.error("Please select at least one service");
    }

    if (formData.applicableOn === "PACKAGE" && formData.packages.length === 0) {
      return toast.error("Please select at least one package");
    }

    mutation.mutate(formData);
  };

  return (
    <div className={styles.formContainer}>
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>
          {/* Row 1 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Tag size={14} /> COUPON NAME *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <ShieldCheck size={14} /> COUPON CODE *
              </label>
              <input
                type="text"
                name="couponCode"
                value={formData.couponCode}
                readOnly
                style={{ backgroundColor: "#f4f7fe", cursor: "not-allowed" }}
              />
            </div>
          </div>

          {/* Row 2 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>DISCOUNT TYPE</label>
              <select name="discountType" value={formData.discountType} onChange={handleChange}>
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED">Fixed Amount</option>
              </select>
            </div>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>DISCOUNT VALUE *</label>
              <input
                type="number"
                name="discount"
                value={formData.discount}
                onChange={handleChange}
                required
                min="0"
              />
            </div>
          </div>

          {/* Row 3 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Calendar size={14} /> VALID FROM *
              </label>
              <input
                type="datetime-local"
                name="validFrom"
                value={formData.validFrom}
                onChange={handleChange}
                required
              />
            </div>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>
                <Calendar size={14} /> VALID TILL *
              </label>
              <input
                type="datetime-local"
                name="validTill"
                value={formData.validTill}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Row 4 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>MIN ORDER AMOUNT</label>
              <input
                type="number"
                name="minOrderAmount"
                value={formData.minOrderAmount}
                onChange={handleChange}
                min="0"
              />
            </div>
            {formData.discountType === "PERCENTAGE" ? (
              <div className={styles.field} style={{ flex: 1 }}>
                <label>MAX DISCOUNT AMOUNT</label>
                <input
                  type="number"
                  name="maxDiscountAmount"
                  value={formData.maxDiscountAmount}
                  onChange={handleChange}
                  min="0"
                />
              </div>
            ) : (
              <div style={{ flex: 1 }}></div>
            )}
          </div>

          {/* Row 5 */}
          <div style={{ display: "flex", gap: "15px", alignItems: "flex-start" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>APPLICABLE ON</label>
              <select name="applicableOn" value={formData.applicableOn} onChange={handleChange}>
                <option value="SERVICE">Service Only</option>
                <option value="PACKAGE">Package Only</option>
              </select>
            </div>

            {formData.applicableOn === "SERVICE" && (
              <div className={styles.field} style={{ flex: 1, position: "relative" }}>
                <label>SELECT SERVICES</label>
                <div
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{
                    border: "1px solid #e0e5f2",
                    borderRadius: "12px",
                    padding: "10px",
                    background: "#fdfdfd",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: "14px",
                      color: formData.services.length ? "#1b2559" : "#707eae",
                    }}
                  >
                    {formData.services.length
                      ? `${formData.services.length} services selected`
                      : "Select services"}
                  </span>
                  <ChevronDown size={16} color="#707eae" />
                </div>
                {isDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 10,
                      marginTop: "5px",
                      maxHeight: "150px",
                      overflowY: "auto",
                      border: "1px solid #e0e5f2",
                      borderRadius: "12px",
                      padding: "10px",
                      background: "#fff",
                      boxShadow: "0px 10px 20px rgba(0,0,0,0.05)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {servicesList.length === 0 ? (
                      <span style={{ fontSize: "13px", color: "#707eae" }}>
                        No services available
                      </span>
                    ) : (
                      servicesList.map((s) => {
                        const id = s._id || s.id;
                        return (
                          <label
                            key={id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              cursor: "pointer",
                              fontSize: "14px",
                              color: "#1b2559",
                              textTransform: "none",
                              fontWeight: "normal",
                              letterSpacing: "normal",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.services.includes(id)}
                              onChange={() => handleCheckboxToggle(id, "services")}
                              style={{ width: "16px", height: "16px", margin: 0 }}
                            />
                            {s.name || s.title}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}

            {formData.applicableOn === "PACKAGE" && (
              <div className={styles.field} style={{ flex: 1, position: "relative" }}>
                <label>SELECT PACKAGES</label>
                <div
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  style={{
                    border: "1px solid #e0e5f2",
                    borderRadius: "12px",
                    padding: "10px",
                    background: "#fdfdfd",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      fontSize: "14px",
                      color: formData.packages.length ? "#1b2559" : "#707eae",
                    }}
                  >
                    {formData.packages.length
                      ? `${formData.packages.length} packages selected`
                      : "Select packages"}
                  </span>
                  <ChevronDown size={16} color="#707eae" />
                </div>
                {isDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 10,
                      marginTop: "5px",
                      maxHeight: "150px",
                      overflowY: "auto",
                      border: "1px solid #e0e5f2",
                      borderRadius: "12px",
                      padding: "10px",
                      background: "#fff",
                      boxShadow: "0px 10px 20px rgba(0,0,0,0.05)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {packagesList.length === 0 ? (
                      <span style={{ fontSize: "13px", color: "#707eae" }}>
                        No packages available
                      </span>
                    ) : (
                      packagesList.map((p) => {
                        const id = p._id || p.id;
                        return (
                          <label
                            key={id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              cursor: "pointer",
                              fontSize: "14px",
                              color: "#1b2559",
                              textTransform: "none",
                              fontWeight: "normal",
                              letterSpacing: "normal",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.packages.includes(id)}
                              onChange={() => handleCheckboxToggle(id, "packages")}
                              style={{ width: "16px", height: "16px", margin: 0 }}
                            />
                            {p.name || p.title}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Row 6 */}
          <div style={{ display: "flex", gap: "15px" }}>
            <div className={styles.field} style={{ flex: 1 }}>
              <label>USAGE LIMIT</label>
              <input
                type="number"
                name="usageLimit"
                value={formData.usageLimit}
                onChange={handleChange}
                min="1"
              />
            </div>
            <div style={{ flex: 1 }}></div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button type="button" onClick={onClose} className={styles.cancelBtn}>
            Cancel
          </button>
          <button type="submit" disabled={mutation.isPending} className={styles.submitBtn}>
            {mutation.isPending ? (
              <>
                <Loader2 size={16} className="gx-spin" /> Saving...
              </>
            ) : editData?._id ? (
              "Update Coupon"
            ) : (
              "Create Coupon"
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CouponForm;
