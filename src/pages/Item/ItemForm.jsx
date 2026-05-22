import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X, Save, Package, DollarSign, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { createItem, updateItem } from "../../services/itemServices";
import { toast } from "react-hot-toast";

const ItemForm = ({ initialData, onClose }) => {
  const queryClient = useQueryClient();
  const isEdit = !!initialData;

  const [formData, setFormData] = useState({
    name: "",
    price: "",
    isActive: true,
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        price: initialData.price || "",
        isActive: initialData.isActive !== undefined ? initialData.isActive : true,
      });
    }
  }, [initialData]);

  const mutation = useMutation({
    mutationFn: (data) =>
      isEdit ? updateItem(initialData._id, data) : createItem(data),
    onSuccess: () => {
      queryClient.invalidateQueries(["componentItems"]);
      toast.success(`Item ${isEdit ? "updated" : "created"} successfully!`);
      onClose();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Something went wrong");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.price) {
      return toast.error("Please fill all required fields");
    }
    mutation.mutate({
      ...formData,
      price: Number(formData.price),
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="gx-input-group">
          <label className="gx-label">ITEM NAME *</label>
          <input
            className="gx-input"
            type="text"
            placeholder="e.g. Wooden Coffin"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
        </div>

        <div className="gx-input-group">
          <label className="gx-label">PRICE (₹) *</label>
          <input
            className="gx-input"
            type="number"
            placeholder="0.00"
            value={formData.price}
            onChange={(e) => setFormData({ ...formData, price: e.target.value })}
            required
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '15px 0' }}>
          <input
            type="checkbox"
            id="isActive"
            checked={formData.isActive}
            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
            style={{ width: '18px', height: '18px', accentColor: '#1089cb' }}
          />
          <label className="gx-label" htmlFor="isActive" style={{ margin: 0, cursor: 'pointer' }}>Item is Active</label>
        </div>

        <div className="gx-form-actions">
          <button type="button" className="gx-btn-neutral" onClick={onClose}>Cancel</button>
          <button type="submit" className="gx-btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="gx-spin" size={18} /> : (isEdit ? "Update Item" : "Create Item")}
          </button>
        </div>
    </form>
  );
};

export default ItemForm;
