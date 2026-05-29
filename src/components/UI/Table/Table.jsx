import React from "react";
import { ChevronDown } from "lucide-react";
import styles from "./table.module.css";

const Table = ({ columns, data = [], sortConfig, onSort, className, loading = false }) => {
  return (
    <div className={`${styles.tableWrapper} ${className || ""}`}>
      <table className={styles.customTable}>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                onClick={() => col.sortable && onSort && onSort(col.key)}
                style={{
                  width: col.width,
                  minWidth: col.minWidth, // Fields ko space dene ke liye minWidth
                  cursor: col.sortable ? "pointer" : "default",
                }}
              >
                <div className={styles.headerContent}>
                  {col.header}
                  {col.sortable && (
                    <div className={styles.sortIcons}>
                      <ChevronDown
                        size={14}
                        strokeWidth={4}
                        fill="currentColor"
                        className={`${styles.sortIcon} ${
                          sortConfig?.key === col.key
                            ? sortConfig.direction === "asc"
                              ? styles.rotate180
                              : styles.activeSort
                            : styles.inactiveSort
                        }`}
                      />
                    </div>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length} className={styles.loadingCell}>
                <div className={styles.loaderWrapper}>
                  <div className={styles.spinner}></div>
                  <span className={styles.loadingText}>Loading...</span>
                </div>
              </td>
            </tr>
          ) : data && data.length > 0 ? (
            data.map((row, i) => (
              <tr key={i}>
                {columns.map((col, j) => (
                  <td key={j}>
                    {col.render ? col.render(row) : row[col.key] || "—"}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length} className={styles.noData}>
                No data available
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
