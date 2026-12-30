const fs = require("fs");

const filesToUpdate = ["src/pages/Item/ManageItems.jsx", "src/pages/Tier/ManageTier.jsx"];

for (const file of filesToUpdate) {
  let content = fs.readFileSync(file, "utf8");

  if (!content.includes("tempFilters")) {
    // Add state variables
    content = content.replace(
      /const \[showColManager, setShowColManager\] = useState\(false\);/,
      `const [showColManager, setShowColManager] = useState(false);\n  const [tempFilters, setTempFilters] = useState({ status: "" });\n  const [appliedFilters, setAppliedFilters] = useState({ status: "" });`,
    );

    // Add handlers
    content = content.replace(
      /const updateSort = useCallback/,
      `const handleApplyFilters = () => {\n    setAppliedFilters({ ...tempFilters });\n    setCurrentPage(1);\n    setShowFilters(false);\n  };\n\n  const handleResetFilters = () => {\n    setTempFilters({ status: "" });\n    setAppliedFilters({ status: "" });\n    setCurrentPage(1);\n    setShowFilters(false);\n  };\n\n  const updateSort = useCallback`,
    );
  }

  // Update the UI
  const targetHTML = `<p style={{ fontSize: '12px', color: '#a3aed0' }}>Filter logic coming soon...</p>`;
  const newHTML = `<div className={commonStyles.inputBox}>\n                      <label>Status</label>\n                      <select value={tempFilters.status} onChange={(e) => setTempFilters({ ...tempFilters, status: e.target.value })}>\n                        <option value="">All Statuses</option>\n                        <option value="Active">Active</option>\n                        <option value="Inactive">Inactive</option>\n                      </select>\n                    </div>\n                  </div>\n                  <div className={commonStyles.popupFooter}>\n                    <button className={commonStyles.resetBtn} onClick={handleResetFilters}>Reset</button>\n                    <button className={commonStyles.applyBtn} onClick={handleApplyFilters}>Apply</button>`;

  content = content.replace(targetHTML, newHTML);

  // Apply filtering logic to the map
  // Usually it maps items, we can just filter before mapping
  if (content.includes("let filteredList = itemsList;")) {
    content = content.replace(
      "let filteredList = itemsList;",
      `let filteredList = itemsList;\n    if (appliedFilters.status === "Active") filteredList = filteredList.filter(item => item.isActive !== false);\n    if (appliedFilters.status === "Inactive") filteredList = filteredList.filter(item => item.isActive === false);`,
    );
  } else if (content.includes("let filteredList = tiersList;")) {
    content = content.replace(
      "let filteredList = tiersList;",
      `let filteredList = tiersList;\n    if (appliedFilters.status === "Active") filteredList = filteredList.filter(item => item.isActive !== false);\n    if (appliedFilters.status === "Inactive") filteredList = filteredList.filter(item => item.isActive === false);`,
    );
  } else if (content.includes("let filteredList = list;")) {
    // Check generic
    content = content.replace(
      "let filteredList = list;",
      `let filteredList = list;\n    if (appliedFilters.status === "Active") filteredList = filteredList.filter(item => item.isActive !== false);\n    if (appliedFilters.status === "Inactive") filteredList = filteredList.filter(item => item.isActive === false);`,
    );
  }

  fs.writeFileSync(file, content);
  console.log(`Updated ${file}`);
}
