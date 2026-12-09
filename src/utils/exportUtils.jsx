import axiosInstance from "../api/axiosInstance";
import { toast } from "react-hot-toast";

export const exportToCSV = (data, fileName, columnsToExport = null) => {
  if (!data || data.length === 0) {
    console.warn("No data to export");
    return;
  }

  // 1. Headers decide karo (Agar columnsToExport di hain toh wahi, warna saari keys)
  const headers = columnsToExport || Object.keys(data[0]);

  // 2. Data ko process karo (Sirf wahi fields lo jo headers mein hain)
  const csvRows = [
    headers.join(","), // Header Row
    ...data.map((row) =>
      headers
        .map((fieldName) => {
          let value = row[fieldName];

          // Nested objects/IDs handle karo (jaise pehle tha)
          if (value && typeof value === "object") {
            value = value.$oid || value.$date || JSON.stringify(value);
          }

          const escaped = String(value ?? "").replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(","),
    ),
  ];

  const csvContent = csvRows.join("\n");

  // 3. Blob aur Download logic (Same as before)
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `${fileName}_${new Date().toLocaleDateString()}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const extractExportId = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return item;
  
  if (item._id) {
    if (typeof item._id === 'string') return item._id;
    if (item._id.$oid) return item._id.$oid;
  }
  
  if (item.id) {
    if (typeof item.id === 'string') return item.id;
  }

  const possibleKeys = [
    'bookingId', 'serviceCartId', 'userId', 'faqId', 'categoryId', 'tierId', 
    'taxId', 'couponId', 'componentItemId', 'serviceId', 'packageId', 
    'bannerId', 'policyId', 'reviewId', 'queryId', 'roleId', 'memberId'
  ];

  for (const k of possibleKeys) {
    if (typeof item[k] === 'string' && /^[0-9a-fA-F]{24}$/.test(item[k])) {
      return item[k];
    }
    if (item[k] && item[k].$oid) return item[k].$oid;
  }
  
  return null;
};

export const exportDataAPI = async (endpoint, payload, fileName) => {
  const tid = toast.loading(`Exporting ${fileName}...`);
  try {
    const response = await axiosInstance.post(endpoint, payload, {
      responseType: "blob", // Assuming API returns a file (CSV/Excel)
    });

    const blob = new Blob([response.data]);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${fileName}_${new Date().toLocaleDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success(`${fileName} exported successfully!`, { id: tid });
  } catch (error) {
    console.error("Export Error:", error);
    toast.error("Failed to export data", { id: tid });
  }
};

