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
